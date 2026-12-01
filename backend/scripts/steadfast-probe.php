<?php
// Read-only: does Steadfast tell the delivery charge before delivery (pending / in review)?
// Looks at stored webhook messages and the tracking history of parcels still on the way.
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

echo "== webhook messages since 30 Nov (status, charge fields present)\n";
foreach (DB::table('webhook_logs')->where('created_at', '>=', '2026-11-30 13:00:00')->orderBy('created_at')->get() as $w) {
    $p = json_decode((string) $w->payload, true);
    $keys = is_array($p) ? implode(',', array_keys($p)) : '-';
    $ch = is_array($p) ? json_encode(array_intersect_key($p, array_flip(['notification_type', 'status', 'delivery_charge', 'cod_amount', 'tracking_message']))) : '';
    echo "  $w->created_at src=$w->source result=$w->processing_result status=$w->status_received keys=$keys $ch\n";
}
$c = DB::table('couriers')->where('code', 'steadfast')->first();
$h = ['Api-Key' => $c->api_key, 'Secret-Key' => $c->api_secret, 'Accept' => 'application/json'];
echo "== tracking history of parcels on the way\n";
foreach (DB::table('orders')->where('is_deleted', false)->whereIn('status', ['shipped'])->whereNotNull('consignment_id')->orderBy('order_number')->limit(8)->get(['id', 'order_number', 'consignment_id']) as $o) {
    $r = Http::withHeaders($h)->timeout(30)->get('https://portal.packzy.com/api/v1/trackings_by_invoice/'.rawurlencode($o->id));
    echo "  #$o->order_number -> ".$r->status()."\n";
    foreach ((array) ($r->json('tracking') ?? []) as $t) echo "     ".substr((string) ($t['created_at'] ?? ''), 0, 16)." type=".($t['tracking_type'] ?? '')." ".($t['text'] ?? '')."\n";
    $s = Http::withHeaders($h)->timeout(30)->get('https://portal.packzy.com/api/v1/status_by_cid/'.rawurlencode($o->consignment_id));
    echo "     status_by_cid: ".$s->body()."\n";
}
echo "== courier_tracking_messages (last 15)\n";
foreach (DB::table('courier_tracking_messages')->orderByDesc('created_at')->limit(15)->get() as $m) echo "  ".json_encode(array_diff_key((array) $m, array_flip(['id', 'order_id'])), JSON_UNESCAPED_UNICODE)."\n";
