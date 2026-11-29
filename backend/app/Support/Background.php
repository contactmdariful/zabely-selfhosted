<?php

namespace App\Support;

use Illuminate\Support\Facades\Log;

/**
 * Work that runs after the response has been sent (EdgeRuntime.waitUntil on Supabase). PHP-FPM and
 * LiteSpeed close the connection first (Symfony calls fastcgi_finish_request / litespeed_finish_request),
 * so the customer never waits for it. Failures are logged, never shown.
 */
final class Background
{
    public static function run(string $label, callable $task): void
    {
        app()->terminating(function () use ($label, $task) {
            try {
                $task();
            } catch (\Throwable $e) {
                Log::error($label, ['error' => $e->getMessage()]);
            }
        });
    }
}
