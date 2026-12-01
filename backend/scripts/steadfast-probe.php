<?php
// Read-only look at what the Steadfast API returns (GET only). Personal fields are masked; keys and numbers are shown.
// Run on the server through Server ops → steadfast-probe.
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

$c = DB::table('couriers')->where('code', 'steadfast')->first();
if (! $c || ! $c->api_key) { echo "no steadfast courier\n"; return; }
$base = 'https://portal.packzy.com/api/v1';
$h = ['Api-Key' => $c->api_key, 'Secret-Key' => $c->api_secret, 'Accept' => 'application/json'];
$mask = function ($v, $k = '') use (&$mask) {
    if (is_array($v)) { $o = []; $i = 0; foreach ($v as $kk => $vv) { if (is_int($kk) && ++$i > 3) { $o[] = '…'.(count($v) - 3).' more'; break; } $o[$kk] = $mask($vv, (string) $kk); } return $o; }
    if (preg_match('/name|phone|address|note|recipient|rider|email|account|number|bank/i', $k) && is_string($v) && $v !== '') return '***';
    return $v;
};
$get = function (string $path) use ($base, $h, $mask) {
    $r = Http::withHeaders($h)->timeout(30)->get($base.$path);
    echo "== GET $path -> ".$r->status()."\n";
    $j = $r->json();
    echo json_encode($j === null ? substr($r->body(), 0, 300) : $mask($j), JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)."\n";
    return $j;
};
$p = $get('/payments');
$list = $p['data']['data'] ?? $p['data'] ?? $p['payments'] ?? (is_array($p) && array_is_list($p) ? $p : []);
$first = is_array($list) ? ($list[0] ?? null) : null;
$pid = is_array($first) ? ($first['payment_id'] ?? $first['id'] ?? null) : null;
if ($pid) $get('/payments/'.rawurlencode((string) $pid));
$get('/stats');
$get('/parcel_states');
$o = DB::table('orders')->where('status', 'delivered')->whereNotNull('consignment_id')->orderByDesc('created_at')->first(['id', 'consignment_id', 'tracking_code']);
if ($o) {
    $get('/status_by_cid/'.rawurlencode($o->consignment_id));
    $get('/status_with_return_status_by_cid/'.rawurlencode($o->consignment_id));
    $get('/trackings_by_invoice/'.rawurlencode($o->id));
}
$get('/parcel_states/delivered');
