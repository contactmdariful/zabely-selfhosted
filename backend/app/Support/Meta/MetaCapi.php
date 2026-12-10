<?php

namespace App\Support\Meta;

use App\Support\Db\Rows;
use App\Support\Orders\OrderEffects;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

/**
 * Port of supabase/functions/meta-capi: one Conversions API event to Graph v21.0. The access token
 * is read only from the staff-only meta_tracking_secrets row, never from the public config row.
 *
 * @return array{0: int, 1: array} HTTP status and JSON body, as the function answered.
 */
final class MetaCapi
{
    public const GRAPH = 'https://graph.facebook.com/v21.0';

    /** @param ?string $orderPlacedFor server-owned OrderPlaced: use the visitor saved on this order */
    public static function send(array $body, ?string $ip, ?string $userAgent, ?string $orderPlacedFor = null, ?string $testEventCode = null): array
    {
        try {
            if ($early = self::precheck($body, $cfg)) {
                return $early;
            }
            $event = self::event($body, $ip, $userAgent, $orderPlacedFor, $cfg);
            [$ok, $status, $meta] = self::post($cfg, [$event], $testEventCode);
            if ($testEventCode === null) {
                MetaEventLog::write([$event], $orderPlacedFor !== null ? 'server' : 'browser', $ok, $status, $orderPlacedFor);
            }

            return [$ok ? 200 : 502, ['success' => $ok, 'status' => $status,
                'meta_response' => is_array($meta) ? $meta : new \stdClass,
                'endpoint_used' => $cfg['endpoint'] === $cfg['dataset'] ? 'dataset_id' : 'pixel_id']];
        } catch (\Throwable $e) {
            // Tracking is best-effort: a transient failure never breaks a storefront page.
            return [202, ['success' => false, 'skipped' => true, 'reason' => $e->getMessage() ?: 'Internal error']];
        }
    }

    /**
     * Browser events on a busy shared host: answer at once and let the scheduler send them in
     * batches (zabely:send-meta-events, every minute), so no PHP worker waits on Facebook.
     * Same early answers as send() when tracking is off or not configured.
     */
    public static function queue(array $body, ?string $ip, ?string $userAgent): array
    {
        try {
            if ($early = self::precheck($body, $cfg)) {
                return $early;
            }
            DB::table('meta_event_queue')->insert([
                'body' => json_encode($body, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE),
                'ip' => $ip !== null ? substr($ip, 0, 64) : null,
                'user_agent' => $userAgent !== null ? substr($userAgent, 0, 1000) : null,
                'attempts' => 0,
                'created_at' => now(),
            ]);

            return [202, ['success' => true, 'queued' => true]];
        } catch (\Throwable $e) {
            return [202, ['success' => false, 'skipped' => true, 'reason' => $e->getMessage() ?: 'Internal error']];
        }
    }

    /** Send queued browser events, up to 500 per Graph call. Returns [sent, dropped]. */
    public static function flushQueue(int $limit = 500): array
    {
        $rows = DB::table('meta_event_queue')->orderBy('id')->limit($limit)->get();
        if ($rows->isEmpty()) {
            return [0, 0];
        }
        $ids = $rows->pluck('id')->all();
        $cfg = null;
        $empty = [];
        if (self::precheck(['event_name' => 'x', 'event_id' => 'x'], $cfg)) {
            // Tracking was switched off after these were queued: drop them, as send() would have.
            DB::table('meta_event_queue')->whereIn('id', $ids)->delete();

            return [0, count($ids)];
        }
        $events = [];
        foreach ($rows as $r) {
            $body = json_decode((string) $r->body, true);
            try {
                $events[] = self::event(is_array($body) ? $body : [], $r->ip, $r->user_agent, null, $cfg);
            } catch (\Throwable) {
                $empty[] = $r->id; // malformed: never sendable
            }
        }
        [$ok, $status] = $events === [] ? [true, 200] : self::post($cfg, $events, null);
        if ($events !== []) {
            MetaEventLog::write($events, 'browser', $ok, $status);
        }
        if ($ok || ($status >= 400 && $status < 500 && $status !== 429)) {
            // Sent — or Facebook refused the batch as invalid, which a retry would not change
            DB::table('meta_event_queue')->whereIn('id', $ids)->delete();
            if (! $ok) {
                logger()->warning('Meta CAPI batch refused', ['status' => $status, 'events' => count($events)]);
            }

            return $ok ? [count($events), count($empty)] : [0, count($ids)];
        }
        DB::table('meta_event_queue')->whereIn('id', $ids)->increment('attempts');
        $dropped = DB::table('meta_event_queue')->whereIn('id', $ids)->where('attempts', '>=', 5)->delete();

        return [0, $dropped];
    }

    /** The early answers of the original function; fills $cfg when the event can be sent. */
    private static function precheck(array $body, ?array &$cfg): ?array
    {
        if (empty($body['event_name']) || empty($body['event_id'])) {
            return [400, ['error' => 'event_name and event_id are required']];
        }
        $rows = DB::table('site_settings')->whereIn('key', ['meta_tracking_config', 'meta_tracking_secrets'])->pluck('value', 'key');
        $config = isset($rows['meta_tracking_config']) ? json_decode((string) $rows['meta_tracking_config'], true) : null;
        if (! $config) {
            return [404, ['error' => 'Meta tracking config not found']];
        }
        $config = is_array($config) ? $config : [];
        $secrets = isset($rows['meta_tracking_secrets']) ? json_decode((string) $rows['meta_tracking_secrets'], true) : [];
        $secrets = is_array($secrets) ? $secrets : [];
        $pixel = ($config['pixel_id'] ?? null) ?: null;
        $dataset = ($config['dataset_id'] ?? null) ?: null;
        $token = ($secrets['capi_access_token'] ?? null) ?: null;
        if (empty($config['server_capi_enabled'])) {
            return [200, ['message' => 'Server CAPI is disabled']];
        }
        if (! $pixel || ! $token) {
            return [400, ['error' => 'Pixel ID or Access Token not configured']];
        }
        $cfg = ['config' => $config, 'pixel' => $pixel, 'dataset' => $dataset, 'token' => $token,
            'endpoint' => $dataset ?: $pixel, 'site_url' => ($config['site_url'] ?? null) ?: 'https://zabely.com'];

        return null;
    }

    private static function event(array $body, ?string $ip, ?string $userAgent, ?string $orderPlacedFor, array $cfg): array
    {
        $allowed = ($cfg['config']['purchase_customer_matching'] ?? null) === true;
        $user = MetaMatching::matchingData($body, $allowed);
        // A returning buyer (signed cookie, set by the server after an order): their hashed details from the database
        // fill what the page did not send, and their customer ID joins the visitor ID.
        if ($allowed && $orderPlacedFor === null && is_string($body['server_customer_id'] ?? null)) {
            $known = ReturningCustomer::matching($body['server_customer_id']);
            foreach (['ph', 'fn', 'ln', 'ct', 'st', 'zp', 'country'] as $k) {
                if (! isset($user[$k]) && ! empty($known[$k])) {
                    $user[$k] = [MetaMatching::hash((string) $known[$k])];
                }
            }
            if (! empty($known['customer_external_id'])) {
                $user['external_id'] = array_values(array_unique([...(array) ($user['external_id'] ?? []), $known['customer_external_id']]));
            }
        }
        if ($ip) {
            $user['client_ip_address'] = $ip;
        }
        // The visitor's IPv6 as their browser saw it (this host is IPv4-only, so the connection shows the shared
        // mobile IPv4): the same address the Pixel reports, so Meta can match the two copies.
        if ($hint = MetaMatching::publicIpv6($body['client_ip_hint'] ?? null)) {
            $user['client_ip_address'] = $hint;
        }
        $user['client_user_agent'] = ($body['client_user_agent'] ?? null) ?: ($userAgent ?? '');
        $savedSource = null;
        if ($orderPlacedFor !== null) {
            $order = DB::table('orders')->where('id', $orderPlacedFor)
                ->first(['ip_address', 'meta_client_ip', 'meta_client_user_agent', 'meta_checkout_url', 'fbp', 'fbc', 'meta_click_time', 'fb_click_id', 'device_id', 'customer_phone']);
            if (! $order) {
                throw new \RuntimeException('Committed order unavailable');
            }
            unset($user['client_ip_address'], $user['client_user_agent']);
            $user = array_merge($user, MetaMatching::originalVisitor(Rows::json('orders', $order)));
            $savedSource = OrderEffects::sourceUrl($order->meta_checkout_url);
            // The buyer as a customer (same ID on every later order and on Purchase), next to the browsing visitor.
            if (isset($user['external_id']) && ($cfg['config']['purchase_customer_matching'] ?? null) === true && ($cid = MetaMatching::customerId($order->customer_phone))) {
                $user['external_id'] = array_values(array_unique([...(array) $user['external_id'], $cid]));
            }
        }

        $now = time();
        $t = $body['event_time'] ?? null;
        $t = is_numeric($t) ? (float) $t : NAN;
        $event = [
            'event_name' => $body['event_name'],
            'event_time' => is_finite($t) && $t <= $now + 60 && $t >= $now - 7 * 86400 ? (int) floor($t) : $now,
            'event_id' => $body['event_id'],
            'action_source' => 'website',
            'event_source_url' => $savedSource ?? OrderEffects::sourceUrl($body['event_source_url'] ?? null) ?? $cfg['site_url'],
            'user_data' => $user === [] ? new \stdClass : $user,
        ];
        $custom = $body['custom_data'] ?? [];
        if (is_array($custom) && $custom !== []) {
            $event['custom_data'] = $custom;
        }

        return $event;
    }

    /** @return array{0: bool, 1: int, 2: mixed} */
    private static function post(array $cfg, array $events, ?string $testEventCode): array
    {
        $payload = ['data' => $events] + ($testEventCode ? ['test_event_code' => $testEventCode] : []);
        $res = Http::timeout(count($events) > 1 ? 30 : 8)->withBody(json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), 'application/json')
            ->post(self::GRAPH.'/'.$cfg['endpoint'].'/events?access_token='.$cfg['token']);

        return [$res->successful(), $res->status(), json_decode($res->body(), true)];
    }
}
