<?php
// Read-only: did Steadfast send the delivery charge before delivery (pending) today?
use Illuminate\Support\Facades\DB;
foreach (DB::table('webhook_logs')->where('created_at', '>=', '2026-12-01 07:30:00')->orderBy('created_at')->get(['created_at', 'order_id', 'status_received', 'processing_result', 'payload']) as $w) {
    $n = $w->order_id ? DB::table('orders')->where('id', $w->order_id)->value('order_number') : null;
    echo "hook $w->created_at #$n status=$w->status_received result=$w->processing_result $w->payload\n";
}
foreach (DB::table('orders')->whereIn('order_number', ['259', '261', '263', '266', '268', '192', '195', '197', '198'])->orderBy('order_number')->get(['order_number', 'status', 'courier_charge', 'courier_charge_source', 'updated_at']) as $o) echo "order ".json_encode($o)."\n";
foreach (DB::table('courier_status_events')->where('created_at', '>=', '2026-12-01 07:30:00')->orderBy('created_at')->get() as $e) { $e = (array) $e; echo "cse ".json_encode(array_intersect_key($e, array_flip(['created_at', 'source', 'raw_status', 'mapped_status', 'status', 'order_id'])))."\n"; }
