<?php

namespace App\Functions;

use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * One ported Supabase Edge Function, served at /functions/v1/{name}[/{subpath}].
 * Same request/response JSON as the Deno original; see each class for its source.
 */
abstract class EdgeFunction
{
    /** Same headers as `npm:@supabase/supabase-js/cors`. */
    public const CORS = [
        'Access-Control-Allow-Origin' => '*',
        'Access-Control-Allow-Headers' => 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
        'Access-Control-Allow-Methods' => 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    ];

    abstract public function handle(Request $request, string $subpath): Response;

    /** Extra CORS headers for this function (e.g. a longer preflight cache). */
    public function cors(): array
    {
        return self::CORS;
    }

    protected function json(mixed $body, int $status = 200): Response
    {
        return response(json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), $status,
            $this->cors() + ['Content-Type' => 'application/json']);
    }

    /**
     * The visitor's IP. Like the Edge runtime this prefers Cloudflare's header — but only when the site
     * is really behind Cloudflare (TRUST_CLOUDFLARE=true); otherwise the connection address, which a
     * visitor cannot fake (on Supabase the platform proxy set X-Forwarded-For; here nothing does).
     */
    protected function clientIp(Request $request): ?string
    {
        if (config('services.trust_cloudflare') && ($cf = $request->header('cf-connecting-ip'))) {
            return $cf;
        }

        return $request->ip();
    }
}
