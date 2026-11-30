<?php

namespace App\Functions;

use App\Support\Meta\MetaCapi;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * /functions/v1/meta-capi — browser events (PageView, ViewContent, AddToCart, the page's fallback
 * OrderPlaced) and the admin "test event" button. The server-owned OrderPlaced is sent from
 * place-order directly (MetaCapi::send), so a signed "internal dispatch" never arrives over HTTP here.
 */
final class MetaCapiFunction extends EdgeFunction
{
    public function handle(Request $request, string $subpath): Response
    {
        $body = json_decode($request->getContent(), true);
        if (! is_array($body) || (array_is_list($body) && $body !== [])) {
            return $this->json(['success' => false, 'skipped' => true, 'reason' => 'Unexpected end of JSON input'], 202);
        }
        if (($body['event_name'] ?? null) === 'OrderPlaced' && ! empty($body['order_dispatch_signature'])) {
            return $this->json(['error' => 'Invalid internal dispatch'], 403);
        }
        // On the shared host browser events are queued (no PHP worker waits on Facebook); see MetaCapi::queue
        [$status, $out] = config('services.meta_capi_queue')
            ? MetaCapi::queue($body, $this->clientIp($request), $request->userAgent())
            : MetaCapi::send($body, $this->clientIp($request), $request->userAgent());

        return $this->json($out, $status);
    }
}
