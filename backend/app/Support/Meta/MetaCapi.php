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
            $name = $body['event_name'] ?? null;
            $id = $body['event_id'] ?? null;
            if (! $name || ! $id) {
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
            $siteUrl = ($config['site_url'] ?? null) ?: 'https://zabely.com';
            if (empty($config['server_capi_enabled'])) {
                return [200, ['message' => 'Server CAPI is disabled']];
            }
            if (! $pixel || ! $token) {
                return [400, ['error' => 'Pixel ID or Access Token not configured']];
            }

            $user = MetaMatching::matchingData($body, ($config['purchase_customer_matching'] ?? null) === true);
            if ($ip) {
                $user['client_ip_address'] = $ip;
            }
            $user['client_user_agent'] = ($body['client_user_agent'] ?? null) ?: ($userAgent ?? '');
            $savedSource = null;
            if ($orderPlacedFor !== null) {
                $order = DB::table('orders')->where('id', $orderPlacedFor)
                    ->first(['ip_address', 'meta_client_user_agent', 'meta_checkout_url', 'fbp', 'fbc', 'meta_click_time', 'fb_click_id', 'device_id']);
                if (! $order) {
                    throw new \RuntimeException('Committed order unavailable');
                }
                unset($user['client_ip_address'], $user['client_user_agent']);
                $user = array_merge($user, MetaMatching::originalVisitor(Rows::json('orders', $order)));
                $savedSource = OrderEffects::sourceUrl($order->meta_checkout_url);
            }

            $now = time();
            $t = $body['event_time'] ?? null;
            $t = is_numeric($t) ? (float) $t : NAN;
            $event = [
                'event_name' => $name,
                'event_time' => is_finite($t) && $t <= $now + 60 && $t >= $now - 7 * 86400 ? (int) floor($t) : $now,
                'event_id' => $id,
                'action_source' => 'website',
                'event_source_url' => $savedSource ?? OrderEffects::sourceUrl($body['event_source_url'] ?? null) ?? $siteUrl,
                'user_data' => $user === [] ? new \stdClass : $user,
            ];
            $custom = $body['custom_data'] ?? [];
            if (is_array($custom) && $custom !== []) {
                $event['custom_data'] = $custom;
            }
            $endpoint = $dataset ?: $pixel;
            $res = Http::timeout(8)->withBody(json_encode(['data' => [$event]] + ($testEventCode ? ['test_event_code' => $testEventCode] : []), JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), 'application/json')
                ->post(self::GRAPH.'/'.$endpoint.'/events?access_token='.$token);
            $meta = json_decode($res->body(), true);

            return [$res->successful() ? 200 : 502, ['success' => $res->successful(), 'status' => $res->status(),
                'meta_response' => is_array($meta) ? $meta : new \stdClass,
                'endpoint_used' => $endpoint === $dataset ? 'dataset_id' : 'pixel_id']];
        } catch (\Throwable $e) {
            // Tracking is best-effort: a transient failure never breaks a storefront page.
            return [202, ['success' => false, 'skipped' => true, 'reason' => $e->getMessage() ?: 'Internal error']];
        }
    }
}
