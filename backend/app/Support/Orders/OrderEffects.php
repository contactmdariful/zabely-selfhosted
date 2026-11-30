<?php

namespace App\Support\Orders;

use App\Support\Background;
use App\Support\Courier\CourierHistory;
use App\Support\Sms\OrderNotifier;

/**
 * What place-order starts after a successful new order (none of it delays or changes the order):
 *  1. order-status-notification for the new order (customer + admin SMS)   — _shared/orderNotification.ts
 *  2. the customer's courier rating (check-courier-history)                — _shared/courierRatingWarmup.ts
 *  3. the single server Meta OrderPlaced                                    — _shared/metaOrderDispatch.ts
 * Plus the pure helpers from _shared/metaCompatible.ts that place-order uses.
 *
 * Each effect is switched on in the PR that ports its function (docs/TODO.md, phase 4).
 */
final class OrderEffects
{
    /** Set to true by the PR that ports meta-capi: until then the page keeps its own server copy. */
    public const META_SENDER_READY = false;

    /** @return bool metaServerOrderPlaced — the page skips its own server OrderPlaced when true. */
    public static function afterOrderPlaced(array $result, array $payload, string $phone, ?string $userAgent): bool
    {
        $isNew = ($result['success'] ?? null) === true && ($result['idempotent'] ?? null) === false && is_string($result['orderId'] ?? null);
        if ($isNew) {
            Background::run('PLACE_ORDER_E02', fn () => self::notifyCreated($result));
            if (strlen(preg_replace('/\D/', '', $phone)) >= 10) {
                Background::run('COURIER_RATING_WARMUP_E01', fn () => self::warmCourierRating($phone));
            }
        }
        if (! self::META_SENDER_READY) {
            return false;
        }
        $owned = self::orderPlacedServerOwned($result, $payload);
        if ($owned && ($result['idempotent'] ?? null) !== true) {
            Background::run('META_DISPATCH_E01', fn () => self::dispatchOrderPlaced($result, $payload, $userAgent));
        }

        return $owned;
    }

    /** dispatchCreatedOrder(): customer "order received" SMS + admin new-order alert. */
    private static function notifyCreated(array $result): void
    {
        [$status, $body] = OrderNotifier::handle(['order_id' => $result['orderId'], 'new_status' => 'pending', 'order_created' => true], true);
        if ($status < 200 || $status > 299) {
            throw new \RuntimeException("Order notification failed ($status)");
        }
        if (($body['success'] ?? null) === false) {
            throw new \RuntimeException('Order notification was not accepted');
        }
    }

    /** warmCourierRating(): fill the rating cache now so the admin list shows the rating at once. */
    private static function warmCourierRating(string $phone): void
    {
        CourierHistory::handle(['phone' => $phone]);
    }

    private static function dispatchOrderPlaced(array $result, array $payload, ?string $userAgent): void
    {
        // Ported with meta-capi (phase 4).
    }

    /** True when this checkout request owns the single server OrderPlaced copy (same for its retry). */
    public static function orderPlacedServerOwned(?array $result, array $raw): bool
    {
        if (($result['success'] ?? null) !== true || ! is_string($result['orderId'] ?? null) || ! preg_match('/^[0-9a-f-]{36}$/i', $result['orderId'])) {
            return false;
        }

        return self::sourceUrl(self::record($raw['meta_context'] ?? null)['event_source_url'] ?? null) !== null;
    }

    // --- _shared/metaCompatible.ts ------------------------------------------------------------

    public static function record(mixed $value): array
    {
        return is_array($value) && ($value === [] || ! array_is_list($value)) ? $value : [];
    }

    /** text(): a non-blank string of at most $max UTF-16 units, trimmed. */
    public static function text(mixed $value, int $max = 1000): ?string
    {
        if (! is_string($value) || self::jsLength($value) > $max) {
            return null;
        }
        $t = preg_replace('/^[\s\x{FEFF}\x{A0}]+|[\s\x{FEFF}\x{A0}]+$/u', '', $value) ?? trim($value);

        return $t === '' ? null : $t;
    }

    /** fbp / fbc cookie: fb.1.<13-digit ms>.<id>, not in the future, younger than 90 days. */
    public static function browserId(mixed $value, ?int $nowMs = null): ?string
    {
        $nowMs ??= (int) floor(microtime(true) * 1000);
        $input = self::text($value, 550);
        if ($input === null || ! preg_match('/^fb\.[12]\.(\d{13})\.([A-Za-z0-9_-]{1,500})$/', $input, $m)) {
            return null;
        }
        $at = (int) $m[1];

        return $at > 0 && $at <= $nowMs && $nowMs - $at < 90 * 86_400_000 ? $input : null;
    }

    /** https://zabely.com page URL without query/fragment, never admin/account/dashboard. */
    public static function sourceUrl(mixed $value): ?string
    {
        $raw = self::text($value, 2048) ?? '';
        $u = parse_url($raw);
        if ($u === false || ! isset($u['scheme'], $u['host'])) {
            return null;
        }
        $host = strtolower($u['host']);
        if (strtolower($u['scheme']) !== 'https' || ! in_array($host, ['zabely.com', 'www.zabely.com'], true)
            || isset($u['user']) || isset($u['pass']) || isset($u['port'])) {
            return null;
        }
        $path = $u['path'] ?? '/';
        if ($path === '') {
            $path = '/';
        }
        if (preg_match('#^/(admin|account|dashboard)(/|$)#', $path)) {
            return null;
        }

        return 'https://'.$host.$path;
    }

    /** checkoutSnapshot(): checkout page URL, browser user agent and ad-click time saved on the order. */
    public static function checkoutSnapshot(array $body, ?string $userAgent, ?int $nowMs = null): array
    {
        $nowMs ??= (int) floor(microtime(true) * 1000);
        $ctx = self::record($body['meta_context'] ?? null);
        $out = [];
        $url = self::sourceUrl(($ctx['event_source_url'] ?? null) ?: ($body['event_source_url'] ?? null));
        if ($url !== null) {
            $out['meta_checkout_url'] = $url;
        }
        if ($userAgent !== null && self::text($userAgent, 2000) !== null) {
            $out['meta_client_user_agent'] = $userAgent;
        }
        $at = $ctx['click_observed_at'] ?? null;
        $at = is_int($at) || (is_float($at) && floor($at) === $at) || (is_string($at) && preg_match('/^\s*\d+\s*$/', $at)) ? (int) $at : null;
        if ($at !== null && $at > 0 && $at <= 9_007_199_254_740_991 && $at <= $nowMs && $nowMs - $at < 90 * 86_400_000) {
            $out['meta_click_time'] = gmdate('Y-m-d\TH:i:s', intdiv($at, 1000)).sprintf('.%03dZ', $at % 1000);
        }

        return $out;
    }

    private static function jsLength(string $s): int
    {
        return intdiv(strlen((string) mb_convert_encoding($s, 'UTF-16LE', 'UTF-8')), 2);
    }
}
