<?php
// Read-only: today's error messages (first line only) and order #268's items.
use Illuminate\Support\Facades\DB;
$f = storage_path('logs/laravel-'.gmdate('Y-m-d').'.log');
foreach (is_file($f) ? file($f) : [] as $l) if (preg_match('/^\[[^\]]+\] \w+\.(ERROR|WARNING)/', $l)) echo substr($l, 0, 400)."\n";
$o = DB::table('orders')->where('order_number', '268')->first(['id', 'status', 'created_at', 'updated_at', 'subtotal', 'total']);
echo json_encode($o)."\n";
if ($o) foreach (DB::table('order_items')->where('order_id', $o->id)->get() as $i) echo json_encode(["size" => $i->size, "color" => $i->color, "id" => $i->id, 'product_id' => $i->product_id, 'qty' => $i->quantity, 'price' => $i->product_price, 'total' => $i->total])."\n";
echo "events: ".json_encode(DB::table('order_events')->where('order_id', $o->id ?? '')->orderBy('created_at')->get(['event_type', 'field', 'old_value', 'new_value', 'source', 'created_at']))."\n";
echo "size column: ".json_encode(DB::select("show columns from order_items like 'size'"))."\n";
