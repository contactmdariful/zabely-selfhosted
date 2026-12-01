<?php
// Read-only: what Steadfast really charges per parcel, by our delivery zone.
// Exact charges only: single-parcel payouts, webhook messages, payment files. Plus the saved estimate setting.
use Illuminate\Support\Facades\DB;

echo "== finance_config: ".DB::table('site_settings')->where('key', 'finance_config')->value('value')."\n";
$single = DB::table('courier_payments')->where('parcels', 1)->pluck('payment_id');
$rows = DB::table('orders')->where('is_deleted', false)->whereNotNull('courier_charge')
    ->where(fn ($q) => $q->whereIn('courier_payment_ref', $single)->orWhereIn('courier_charge_source', ['webhook', 'statement', 'manual']))
    ->get(['order_number', 'shipping_zone', 'status', 'courier_charge', 'courier_charge_source', 'courier_payment_ref', 'shipping_cost', 'delivered_at']);
echo "== exact charges: ".count($rows)."\n";
foreach ($rows as $r) echo "  #$r->order_number zone=$r->shipping_zone status=$r->status charge=$r->courier_charge src=$r->courier_charge_source ref=$r->courier_payment_ref customer_paid=$r->shipping_cost delivered=$r->delivered_at\n";
echo "== payouts where every parcel is one zone (charge per parcel = due_bills / parcels):\n";
foreach (DB::table('courier_payments')->orderBy('paid_at')->get() as $p) {
    $zones = DB::table('orders')->where('courier_payment_ref', $p->payment_id)->pluck('shipping_zone')->unique()->values()->all();
    $per = $p->parcels ? round($p->due_bills / $p->parcels, 1) : 0;
    echo "  $p->payment_id paid=".substr((string) $p->paid_at, 0, 10)." parcels=$p->parcels due=$p->due_bills per_parcel=$per zones=".implode('/', $zones)."\n";
}
echo "== in transit / waiting now (charge still estimated):\n";
foreach (DB::table('orders')->where('is_deleted', false)->whereIn('status', ['confirmed', 'shipped'])->orderBy('order_number')->get(['order_number', 'shipping_zone', 'status', 'consignment_id', 'shipping_cost', 'courier_charge']) as $o)
    echo "  #$o->order_number $o->status zone=$o->shipping_zone cid=".($o->consignment_id ? 'yes' : 'no')." customer_paid=$o->shipping_cost charge=".($o->courier_charge ?? 'estimate')."\n";
