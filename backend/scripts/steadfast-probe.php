<?php
// Read-only look at the Steadfast payments API (GET only): every payment with its totals and parcel count.
// Run on the server through Server ops → steadfast-probe.
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

$c = DB::table('couriers')->where('code', 'steadfast')->first();
if (! $c || ! $c->api_key) { echo "no steadfast courier\n"; return; }
$base = 'https://portal.packzy.com/api/v1';
$h = ['Api-Key' => $c->api_key, 'Secret-Key' => $c->api_secret, 'Accept' => 'application/json'];
$seen = [];
for ($page = 1; $page <= 20; $page++) {
    $r = Http::withHeaders($h)->timeout(30)->get("$base/payments", ['page' => $page]);
    $list = $r->json('payments') ?? [];
    echo "== page $page -> ".$r->status()." ".count($list)." payments; keys: ".implode(',', array_keys($r->json() ?? []))."\n";
    $new = 0;
    foreach ($list as $p) { if (isset($seen[$p['payment_id']])) continue; $seen[$p['payment_id']] = $p; $new++; }
    if (! $new) break;
}
echo "== ".count($seen)." payments\n";
$ours = 0; $all = 0;
foreach ($seen as $id => $p) {
    $d = Http::withHeaders($h)->timeout(30)->get("$base/payments/".rawurlencode($id))->json('payment') ?? [];
    $cons = $d['consignments'] ?? [];
    $cod = array_sum(array_map(fn ($x) => (float) ($x['cod_amount'] ?? 0), $cons));
    $st = array_count_values(array_map(fn ($x) => (string) ($x['status'] ?? '?'), $cons));
    $matched = DB::table('orders')->whereIn('consignment_id', array_map(fn ($x) => (string) $x['consignment_id'], $cons))->count();
    $all += count($cons); $ours += $matched;
    echo "$id paid={$p['paid_at']} amount={$p['amount']} due_bills={$p['due_bills']} paid_bills={$p['paid_bills']} charges={$p['charges']} total={$p['total']} | parcels=".count($cons)." cod_sum=$cod matched_orders=$matched status=".json_encode($st)."\n";
    if ($id === 'SFC-33571260') echo "   keys of a parcel: ".implode(',', array_keys($cons[0] ?? []))."\n";
}
echo "== parcels in payments: $all, matched to our orders: $ours\n";
echo "== orders with consignment: ".DB::table('orders')->whereNotNull('consignment_id')->count().", delivered/partial/returned: ".DB::table('orders')->whereIn('status', ['delivered', 'partial_delivered', 'returned'])->count()."\n";
