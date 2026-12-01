<?php
// Read-only: today's error messages (first line only) and order #268's items.
use Illuminate\Support\Facades\DB;
$f = storage_path('logs/laravel-'.gmdate('Y-m-d').'.log');
foreach (is_file($f) ? file($f) : [] as $l) if (preg_match('/^\[[^\]]+\] \w+\.(ERROR|WARNING)/', $l)) echo substr($l, 0, 400)."\n";
$o = DB::table('orders')->where('order_number', '268')->first(['id', 'status', 'source', 'created_at']);
echo json_encode($o)."\n";
if ($o) foreach (DB::table('order_items')->where('order_id', $o->id)->get() as $i) echo json_encode(['id' => $i->id, 'product_id' => $i->product_id, 'qty' => $i->quantity, 'price' => $i->product_price, 'total' => $i->total])."\n";
