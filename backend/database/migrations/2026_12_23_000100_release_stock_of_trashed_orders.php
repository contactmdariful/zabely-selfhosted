<?php

use App\Support\Orders\OrderStock;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/** Orders already sitting in Trash (not picked up, not cancelled) still held stock: give it back, as trashing now does. */
return new class extends Migration
{
    public function up(): void
    {
        $now = now('UTC')->format('Y-m-d H:i:s.u');
        foreach (DB::table('orders')->where('is_deleted', 1)->get() as $o) {
            if (OrderStock::isHeld((array) $o)) {
                DB::transaction(function () use ($o, $now) {
                    OrderStock::release((string) $o->id, 'order_trashed');
                    DB::table('orders')->where('id', $o->id)->update(['stock_released_at' => $now]);
                });
            }
        }
    }

    public function down(): void {}
};
