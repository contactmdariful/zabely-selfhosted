<?php

namespace App\Support\Rest\Hooks;

use App\Support\Seo\Redirects;

/** A changed product slug leaves a redirect behind, so old links (ads, Google, shared messages) keep working. */
final class SeoTriggers
{
    private static bool $registered = false;

    public static function register(): void
    {
        if (self::$registered) {
            return;
        }
        self::$registered = true;
        WriteHooks::on('products', 'afterUpdate', function (array &$old, array &$changes) {
            if (isset($changes['slug']) && is_string($changes['slug']) && is_string($old['slug'] ?? null)) {
                Redirects::recordMove('/product/', $old['slug'], $changes['slug']);
            }
        });
    }
}
