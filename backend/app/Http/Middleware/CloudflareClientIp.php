<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Behind the Cloudflare proxy every request arrives from a Cloudflare address. With
 * TRUST_CLOUDFLARE=true the visitor's own IP (CF-Connecting-IP) becomes the request IP everywhere:
 * rate limits, order IP rules, fraud checks and Meta matching.
 */
class CloudflareClientIp
{
    public function handle(Request $request, Closure $next): Response
    {
        if (config('services.trust_cloudflare')) {
            $ip = trim((string) $request->header('cf-connecting-ip'));
            if ($ip !== '' && filter_var($ip, FILTER_VALIDATE_IP)) {
                $request->server->set('REMOTE_ADDR', $ip);
            }
        }

        return $next($request);
    }
}
