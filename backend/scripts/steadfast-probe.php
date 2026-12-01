<?php
// Read-only: order #263 — what changed when it was marked delivered, and SMS sent for it.
use Illuminate\Support\Facades\DB;
$o = DB::table('orders')->where('order_number', '263')->first(['id', 'status', 'payment_status', 'delivered_at', 'consignment_id', 'courier_charge', 'courier_charge_source', 'cod_collected', 'updated_at']);
echo json_encode($o)."\n";
foreach (DB::table('order_events')->where('order_id', $o->id)->orderBy('created_at')->get(['event_type', 'field', 'old_value', 'new_value', 'source', 'created_at']) as $e) echo json_encode($e)."\n";
if (DB::getSchemaBuilder()->hasTable('sms_logs')) foreach (DB::table('sms_logs')->where('created_at', '>=', '2026-12-01 00:00:00')->orderBy('created_at')->get() as $l) { $l = (array) $l; unset($l['message'], $l['phone'], $l['recipient'], $l['response']); echo 'sms '.json_encode($l)."\n"; }
echo "webhooks today: ".json_encode(DB::table('webhook_logs')->where('created_at', '>=', '2026-12-01 07:30:00')->get(['created_at', 'status_received', 'processing_result', 'payload']))."\n";
