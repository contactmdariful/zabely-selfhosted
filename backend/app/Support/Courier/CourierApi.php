<?php

namespace App\Support\Courier;

use Illuminate\Http\Client\Response as HttpResponse;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Courier HTTP calls of supabase/functions/courier/index.ts: Pathao, Steadfast, RedX.
 * Same endpoints, headers, bodies and error messages. Failures throw \RuntimeException.
 */
final class CourierApi
{
    public const PATHAO = 'https://api-hermes.pathao.com';

    public const STEADFAST = 'https://portal.packzy.com/api/v1';

    public const PATHAO_SANDBOX = 'https://courier-api-sandbox.pathao.com';

    public const REDX = 'https://openapi.redx.com.bd/v1.0.0-beta';

    public const REDX_SANDBOX = 'https://sandbox.redx.com.bd/v1.0.0-beta';

    public const ECOURIER = 'https://backoffice.ecourier.com.bd/api';

    public const ECOURIER_SANDBOX = 'https://staging.ecourier.com.bd/api';

    /** 8801XXXXXXXXX / 881XXXXXXXXX → 01XXXXXXXXX; anything else stays digits only. */
    public static function normalizeBDPhone(string $phone): string
    {
        $c = preg_replace('/[^0-9]/', '', $phone);
        if (str_starts_with($c, '880') && strlen($c) === 13) {
            return '0'.substr($c, 3);
        }
        if (str_starts_with($c, '88') && strlen($c) === 13) {
            return '0'.substr($c, 2);
        }

        return $c;
    }

    // --- Pathao ------------------------------------------------------------------------------------

    public static function pathaoBase(array $config): string
    {
        return CourierConfig::sandbox($config['x'] ?? []) ? self::PATHAO_SANDBOX : self::PATHAO;
    }

    /**
     * Pathao merchant API login: password grant with client id/secret + the merchant's username (email) and
     * password. The token is cached until shortly before it expires (Pathao tokens last days).
     */
    public static function pathaoToken(array $config, bool $fresh = false): string
    {
        $x = $config['x'] ?? [];
        $user = CourierConfig::str($x, 'username');
        $pass = CourierConfig::str($x, 'password');
        if (! $config['api_key'] || ! $config['api_secret'] || $user === '' || $pass === '') {
            throw new \RuntimeException('Pathao: Client ID, Client Secret, Username (email) এবং Password — চারটাই সেটিংসে দিতে হবে');
        }
        $base = self::pathaoBase($config);
        $ck = 'pathao_token_'.md5($base.$config['api_key'].$user.$pass);
        if (! $fresh && is_string($t = Cache::get($ck)) && $t !== '') {
            return $t;
        }
        $r = Http::timeout(20)->asJson()->acceptJson()->post($base.'/aladdin/api/v1/issue-token', [
            'client_id' => $config['api_key'], 'client_secret' => $config['api_secret'],
            'username' => $user, 'password' => $pass, 'grant_type' => 'password',
        ]);
        $d = $r->json();
        $token = is_array($d) ? ($d['access_token'] ?? null) : null;
        if (! $r->successful() || ! is_string($token) || $token === '') {
            $why = is_array($d) ? ($d['message'] ?? $d['error_description'] ?? $d['error'] ?? null) : null;
            throw new \RuntimeException('Pathao auth failed'.($r->status() ? " (HTTP {$r->status()})" : '').': '.(is_string($why) ? $why : mb_substr($r->body(), 0, 200)));
        }
        $ttl = is_numeric($d['expires_in'] ?? null) ? max(60, (int) $d['expires_in'] - 300) : 3600;
        Cache::put($ck, $token, $ttl);

        return $token;
    }

    /** GET/POST to Pathao with a cached token; one retry with a fresh token after a 401. */
    private static function pathaoCall(array $config, string $method, string $path, array $body = []): HttpResponse
    {
        for ($try = 0; $try < 2; $try++) {
            $req = Http::timeout(30)->acceptJson()->withToken(self::pathaoToken($config, $try === 1));
            $r = $method === 'GET' ? $req->get(self::pathaoBase($config).$path) : $req->asJson()->post(self::pathaoBase($config).$path, $body);
            if ($r->status() !== 401) {
                return $r;
            }
        }

        return $r;
    }

    private static function pathaoMessage(HttpResponse $r): string
    {
        $d = $r->json();
        if (is_array($d)) {
            $parts = [];
            if (is_string($d['message'] ?? null)) {
                $parts[] = $d['message'];
            }
            foreach ((array) ($d['errors'] ?? []) as $k => $v) {
                $parts[] = $k.': '.(is_array($v) ? implode(', ', array_map('strval', $v)) : (string) $v);
            }
            if ($parts) {
                return implode(' | ', $parts);
            }
        }

        return mb_substr($r->body(), 0, 300);
    }

    /** @return list<array<string, mixed>> */
    public static function pathaoList(array $config, string $what, ?string $parent = null): array
    {
        $path = match ($what) {
            'stores' => '/aladdin/api/v1/stores',
            'cities' => '/aladdin/api/v1/countries/1/city-list',
            'zones' => '/aladdin/api/v1/cities/'.rawurlencode((string) $parent).'/zone-list',
            'areas' => '/aladdin/api/v1/zones/'.rawurlencode((string) $parent).'/area-list',
            default => throw new \RuntimeException('Unknown Pathao list'),
        };
        $r = self::pathaoCall($config, 'GET', $path);
        if (! $r->successful()) {
            throw new \RuntimeException('Pathao '.$what.' failed: '.self::pathaoMessage($r));
        }
        $d = $r->json('data.data') ?? $r->json('data') ?? [];

        return is_array($d) && array_is_list($d) ? $d : [];
    }

    public static function createPathao(array $config, array $req): array
    {
        $x = $config['x'] ?? [];
        $store = self::or($req['store_id'] ?? null, CourierConfig::str($x, 'store_id'));
        if (! $store) { // fall back to the merchant's default store
            $stores = self::pathaoList($config, 'stores');
            foreach ($stores as $s) {
                if (! empty($s['is_default_store']) || $store === '') {
                    $store = $s['store_id'] ?? '';
                    if (! empty($s['is_default_store'])) {
                        break;
                    }
                }
            }
        }
        if (! $store) {
            throw new \RuntimeException('Pathao: কোনো Store পাওয়া যায়নি — Pathao merchant panel-এ আগে একটি Store খুলুন');
        }
        $body = [
            'store_id' => (int) $store,
            'merchant_order_id' => $req['order_id'] ?? null,
            'recipient_name' => $req['recipient_name'] ?? null,
            'recipient_phone' => self::normalizeBDPhone((string) ($req['recipient_phone'] ?? '')),
            'recipient_address' => $req['recipient_address'] ?? null,
            'delivery_type' => (int) self::or(CourierConfig::str($x, 'delivery_type'), 48),
            'item_type' => 2,
            'special_instruction' => self::or($req['special_instruction'] ?? null, ''),
            'item_quantity' => 1,
            'item_weight' => (float) self::or($req['item_weight'] ?? null, self::or(CourierConfig::str($x, 'default_weight'), 0.5)),
            'amount_to_collect' => (int) round((float) ($req['amount_to_collect'] ?? 0)),
            'item_description' => self::or($req['item_description'] ?? null, 'Order items'),
        ];
        // City / zone / area are optional: Pathao reads them from the address when they are not given.
        foreach (['city', 'zone', 'area'] as $k) {
            $v = self::or($req['recipient_'.$k] ?? null, CourierConfig::str($x, 'default_'.$k.'_id'));
            if ($v) {
                $body['recipient_'.$k] = (int) $v;
            }
        }
        $r = self::pathaoCall($config, 'POST', '/aladdin/api/v1/orders', $body);
        if (! $r->successful()) {
            throw new \RuntimeException('Pathao order creation failed: '.self::pathaoMessage($r));
        }
        $id = self::str($r->json('data.consignment_id'));
        if ($id === '') {
            throw new \RuntimeException('Pathao: consignment id পাওয়া যায়নি: '.mb_substr($r->body(), 0, 200));
        }

        return ['consignment_id' => $id, 'tracking_code' => $id];
    }

    public static function trackPathao(array $config, string $consignmentId): array
    {
        $r = self::pathaoCall($config, 'GET', '/aladdin/api/v1/orders/'.rawurlencode($consignmentId).'/info');
        if (! $r->successful()) {
            throw new \RuntimeException('Pathao tracking failed: '.self::pathaoMessage($r));
        }
        $data = $r->json('data');

        return ['status' => self::or(is_array($data) ? ($data['order_status'] ?? null) : null, 'unknown'), 'details' => $data];
    }

    // --- Steadfast ---------------------------------------------------------------------------------

    public static function createSteadfast(array $config, array $req): array
    {
        if (! $config['api_key'] || ! $config['api_secret']) {
            throw new \RuntimeException('Steadfast API credentials not configured');
        }
        // Steadfast answers malformed input with an HTML HTTP 500, so send exactly what its docs allow:
        // invoice = letters/digits/-/_ only, 11-digit phone, whole-taka COD, address <= 250 chars.
        $payload = [
            'invoice' => preg_replace('/[^A-Za-z0-9_\-]/', '', (string) self::or($req['invoice_ref'] ?? null, $req['order_id'] ?? '')) ?: null,
            'recipient_name' => mb_substr(trim((string) ($req['recipient_name'] ?? '')), 0, 100),
            'recipient_phone' => self::normalizeBDPhone((string) ($req['recipient_phone'] ?? '')),
            'recipient_address' => mb_substr(trim(preg_replace('/\s+/', ' ', (string) ($req['recipient_address'] ?? ''))), 0, 250),
            'cod_amount' => (int) round((float) ($req['amount_to_collect'] ?? 0)),
            'note' => mb_substr((string) self::or($req['special_instruction'] ?? null, ''), 0, 250),
        ];
        $r = Http::timeout(30)->withHeaders(['Api-Key' => $config['api_key'], 'Secret-Key' => $config['api_secret']])->asJson()
            ->post(self::STEADFAST.'/create_order', $payload);
        if (! $r->successful()) {
            Log::warning('STEADFAST_CREATE_FAILED', [
                'status' => $r->status(), 'body' => mb_substr(strip_tags($r->body()), 0, 300),
                'phone_len' => strlen($payload['recipient_phone']), 'address_len' => mb_strlen($payload['recipient_address']),
                'cod' => $payload['cod_amount'], 'invoice' => $payload['invoice'],
            ]);
            throw new \RuntimeException(self::isHtml($r)
                ? 'Steadfast server error (HTTP '.$r->status().'). Steadfast-এর সার্ভার সমস্যা বা ডাটা সমস্যা — ফোন ১১ ডিজিট ও ঠিকানা ঠিক আছে কিনা দেখে কিছুক্ষণ পরে আবার চেষ্টা করুন।'
                : 'Steadfast order creation failed: '.$r->body());
        }
        $c = self::data($r)['consignment'] ?? [];

        return ['consignment_id' => self::str($c['consignment_id'] ?? null), 'tracking_code' => self::or($c['tracking_code'] ?? null, '')];
    }

    public static function trackSteadfast(array $config, string $consignmentId, ?string $trackingCode): array
    {
        if (! $config['api_key'] || ! $config['api_secret']) {
            throw new \RuntimeException('Steadfast API credentials not configured');
        }
        $url = $trackingCode ? self::STEADFAST.'/status_by_trackingcode/'.$trackingCode : self::STEADFAST.'/status_by_cid/'.$consignmentId;
        $r = Http::withHeaders(['Api-Key' => $config['api_key'], 'Secret-Key' => $config['api_secret']])->get($url);
        if (! $r->successful()) {
            throw new \RuntimeException(self::isHtml($r)
                ? 'Steadfast server error (HTTP '.$r->status().'). সার্ভার সাময়িকভাবে অনুপলব্ধ।'
                : 'Steadfast tracking failed: '.$r->body());
        }
        $data = self::data($r);

        return ['status' => self::or(is_array($data) ? ($data['delivery_status'] ?? null) : null, 'unknown'), 'details' => $data];
    }

    public static function steadfastBalance(array $config): string
    {
        if (! $config['api_key'] || ! $config['api_secret']) {
            throw new \RuntimeException('Steadfast API credentials not configured');
        }
        $r = Http::timeout(20)->withHeaders(['Api-Key' => $config['api_key'], 'Secret-Key' => $config['api_secret']])->get(self::STEADFAST.'/get_balance');
        if (! $r->successful()) {
            throw new \RuntimeException('Steadfast সংযোগ ব্যর্থ (HTTP '.$r->status().')');
        }

        return 'Steadfast সংযোগ ঠিক আছে — ব্যালেন্স: '.self::str($r->json('current_balance'));
    }

    // --- RedX --------------------------------------------------------------------------------------

    public static function redxBase(array $config): string
    {
        return CourierConfig::sandbox($config['x'] ?? []) ? self::REDX_SANDBOX : self::REDX;
    }

    private static function redx(array $config)
    {
        if (! $config['api_key']) {
            throw new \RuntimeException('RedX API credentials not configured');
        }

        return Http::timeout(30)->acceptJson()->withHeaders(['API-ACCESS-TOKEN' => 'Bearer '.$config['api_key']]);
    }

    /** @return list<array<string, mixed>> */
    public static function redxAreas(array $config): array
    {
        $r = self::redx($config)->get(self::redxBase($config).'/areas');
        if (! $r->successful()) {
            throw new \RuntimeException('RedX areas failed: '.mb_substr($r->body(), 0, 300));
        }
        $d = $r->json('areas') ?? $r->json();

        return is_array($d) && array_is_list($d) ? $d : [];
    }

    public static function createRedx(array $config, array $req): array
    {
        $x = $config['x'] ?? [];
        $address = (string) ($req['recipient_address'] ?? '');
        $areaId = (int) self::or($req['recipient_zone'] ?? null, 0);
        $areaName = (string) self::or($req['recipient_area'] ?? null, '');
        if (! $areaId) {
            // Match one of RedX's delivery areas by name inside the customer's address; else use the configured default.
            $best = null;
            foreach (self::redxAreas($config) as $a) {
                $n = trim((string) ($a['name'] ?? ''));
                if (mb_strlen($n) >= 3 && mb_stripos($address, $n) !== false && ($best === null || mb_strlen($n) > mb_strlen($best['name']))) {
                    $best = ['id' => (int) ($a['id'] ?? 0), 'name' => $n];
                }
            }
            if ($best && $best['id']) {
                [$areaId, $areaName] = [$best['id'], $best['name']];
            } else {
                $areaId = (int) CourierConfig::str($x, 'default_area_id');
                $areaName = CourierConfig::str($x, 'default_area_name');
            }
        }
        if (! $areaId || $areaName === '') {
            throw new \RuntimeException('RedX: ঠিকানা থেকে delivery area মেলেনি — সেটিংসে Default Area ID ও Default Area Name দিন');
        }
        $amount = (int) round((float) ($req['amount_to_collect'] ?? 0));
        $body = [
            'customer_name' => $req['recipient_name'] ?? null,
            'customer_phone' => self::normalizeBDPhone((string) ($req['recipient_phone'] ?? '')),
            'delivery_area' => $areaName,
            'delivery_area_id' => $areaId,
            'customer_address' => $address,
            'merchant_invoice_id' => (string) ($req['order_id'] ?? ''),
            'cash_collection_amount' => (string) $amount,
            'parcel_weight' => (int) self::or($req['item_weight'] ?? null, 500),
            'instruction' => self::or($req['special_instruction'] ?? null, ''),
            'value' => $amount,
            'parcel_details_json' => [[
                'name' => self::or($req['item_description'] ?? null, 'Order items'), 'category' => 'General', 'value' => $amount,
            ]],
        ];
        $store = self::or($req['store_id'] ?? null, CourierConfig::str($x, 'pickup_store_id'));
        if ($store) {
            $body['pickup_store_id'] = (int) $store;
        }
        $r = self::redx($config)->asJson()->post(self::redxBase($config).'/parcel', $body);
        if (! $r->successful()) {
            throw new \RuntimeException('RedX order creation failed: '.mb_substr($r->body(), 0, 300));
        }
        $id = self::str($r->json('tracking_id'));
        if ($id === '') {
            throw new \RuntimeException('RedX: tracking id পাওয়া যায়নি: '.mb_substr($r->body(), 0, 200));
        }

        return ['consignment_id' => $id, 'tracking_code' => $id];
    }

    public static function trackRedx(array $config, string $trackingId): array
    {
        // /parcel/info carries the parcel's current status; /parcel/track is only the timeline (fallback).
        $r = self::redx($config)->get(self::redxBase($config).'/parcel/info/'.rawurlencode($trackingId));
        if ($r->successful() && is_string($s = $r->json('parcel.status')) && $s !== '') {
            return ['status' => $s, 'details' => $r->json()];
        }
        $t = self::redx($config)->get(self::redxBase($config).'/parcel/track/'.rawurlencode($trackingId));
        if (! $t->successful()) {
            throw new \RuntimeException('RedX tracking failed: '.mb_substr($t->body(), 0, 300));
        }
        $events = $t->json('tracking');
        $last = is_array($events) && $events ? end($events) : null;
        $msg = is_array($last) ? ($last['message_en'] ?? null) : null;

        return ['status' => self::or($msg, 'unknown'), 'details' => $t->json()];
    }

    // --- eCourier ----------------------------------------------------------------------------------

    public static function ecourierBase(array $config): string
    {
        return CourierConfig::sandbox($config['x'] ?? []) ? self::ECOURIER_SANDBOX : self::ECOURIER;
    }

    /** @return array<string, string> */
    public static function ecourierHeaders(array $config): array
    {
        $uid = CourierConfig::str($config['x'] ?? [], 'user_id');
        if (! $config['api_key'] || ! $config['api_secret'] || $uid === '') {
            throw new \RuntimeException('eCourier: API Key, API Secret এবং User ID — তিনটাই সেটিংসে দিতে হবে');
        }

        return ['API-KEY' => $config['api_key'], 'API-SECRET' => $config['api_secret'], 'USER-ID' => $uid];
    }

    /** @return list<array<string, mixed>> */
    public static function ecourierList(array $config, string $what, array $body = []): array
    {
        $path = match ($what) {
            'cities' => '/city-list', 'thanas' => '/thana-list', 'postcodes' => '/postcode-list',
            'areas' => '/area-list', 'packages' => '/packages',
            default => throw new \RuntimeException('Unknown eCourier list'),
        };
        $r = Http::timeout(30)->acceptJson()->withHeaders(self::ecourierHeaders($config))->asJson()->post(self::ecourierBase($config).$path, $body ?: new \stdClass);
        if (! $r->successful()) {
            throw new \RuntimeException('eCourier '.$what.' failed: '.mb_substr($r->body(), 0, 300));
        }
        $d = $r->json('message') ?? $r->json('data') ?? $r->json();

        return is_array($d) && array_is_list($d) ? $d : [];
    }

    public static function createEcourier(array $config, array $req): array
    {
        $x = $config['x'] ?? [];
        $need = [];
        $f = fn (string $k) => CourierConfig::str($x, $k);
        foreach (['default_city' => 'City', 'default_thana' => 'Thana', 'default_area' => 'Area', 'default_zip' => 'Zip', 'package_code' => 'Package Code'] as $k => $label) {
            if ($f($k) === '') {
                $need[] = $label;
            }
        }
        if ($need) {
            throw new \RuntimeException('eCourier: সেটিংসে এগুলো দিন — '.implode(', ', $need));
        }
        $amount = (int) round((float) ($req['amount_to_collect'] ?? 0));
        $address = (string) ($req['recipient_address'] ?? '');
        $body = [
            'recipient_name' => mb_substr((string) ($req['recipient_name'] ?? ''), 0, 250),
            'recipient_mobile' => self::normalizeBDPhone((string) ($req['recipient_phone'] ?? '')),
            'recipient_city' => mb_substr((string) self::or($req['recipient_city'] ?? null, $f('default_city')), 0, 40),
            'recipient_thana' => mb_substr((string) self::or($req['recipient_zone'] ?? null, $f('default_thana')), 0, 40),
            'recipient_area' => mb_substr((string) self::or($req['recipient_area'] ?? null, $f('default_area')), 0, 40),
            'recipient_zip' => $f('default_zip'),
            'recipient_address' => mb_substr($address, 0, 40),
            'comments' => mb_substr(trim($address.' '.(string) ($req['special_instruction'] ?? '')), 0, 250),
            'package_code' => $f('package_code'),
            'product_id' => (string) ($req['order_id'] ?? ''),
            'product_price' => $amount,
            'payment_method' => $amount > 0 ? 'COD' : 'MPAY',
            'number_of_item' => 1,
            'parcel_type' => 'BOX',
        ];
        $r = Http::timeout(30)->acceptJson()->withHeaders(self::ecourierHeaders($config))->asJson()->post(self::ecourierBase($config).'/order-place', $body);
        $id = self::str($r->json('ID'));
        if (! $r->successful() || $id === '') {
            $errs = $r->json('errors');
            $why = is_array($errs) && $errs ? json_encode($errs, JSON_UNESCAPED_UNICODE) : ($r->json('message') ?? mb_substr($r->body(), 0, 300));
            throw new \RuntimeException('eCourier order creation failed: '.(is_string($why) ? $why : json_encode($why)));
        }

        return ['consignment_id' => $id, 'tracking_code' => $id];
    }

    public static function trackEcourier(array $config, string $ecr): array
    {
        $r = Http::timeout(30)->acceptJson()->withHeaders(self::ecourierHeaders($config))->asJson()->post(self::ecourierBase($config).'/track', ['ecr' => $ecr]);
        if (! $r->successful()) {
            throw new \RuntimeException('eCourier tracking failed: '.mb_substr($r->body(), 0, 300));
        }

        return ['status' => self::ecourierStatus($r->json()), 'details' => $r->json()];
    }

    /** Newest status name of an eCourier /track answer (`query_data` is oldest → newest). */
    public static function ecourierStatus(mixed $data): string
    {
        $q = is_array($data) ? ($data['query_data'] ?? null) : null;
        if (is_array($q) && isset($q['status']) && is_array($q['status'])) {
            $q = $q['status'];
        }
        if (is_array($q) && $q !== [] && array_is_list($q)) {
            $last = end($q);
            if (is_array($last)) {
                $s = $last['status'] ?? $last['status_name'] ?? $last['name'] ?? null;

                return is_string($s) && $s !== '' ? $s : 'unknown';
            }
        }

        return 'unknown';
    }

    // --- helpers -----------------------------------------------------------------------------------

    /** response.json(): throws like JavaScript when the body is not JSON. */
    private static function data(HttpResponse $r): mixed
    {
        return json_decode($r->body(), true, 512, JSON_THROW_ON_ERROR);
    }

    private static function isHtml(HttpResponse $r): bool
    {
        $t = trim($r->body());

        return str_starts_with($t, '<!') || str_starts_with($t, '<html');
    }

    /** JavaScript `a || b`. */
    private static function or(mixed $a, mixed $b): mixed
    {
        return ($a === null || $a === false || $a === '' || $a === 0 || $a === 0.0) ? $b : $a;
    }

    /** `x?.toString() || ""` */
    private static function str(mixed $v): string
    {
        return $v === null ? '' : self::js($v);
    }

    /** String(x) for JSON values. */
    public static function js(mixed $v): string
    {
        return match (true) {
            $v === null => 'null',
            is_bool($v) => $v ? 'true' : 'false',
            is_array($v) => array_is_list($v) ? implode(',', array_map([self::class, 'js'], $v)) : '[object Object]',
            default => (string) $v,
        };
    }
}
