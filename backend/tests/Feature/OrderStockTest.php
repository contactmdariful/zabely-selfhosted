<?php

namespace Tests\Feature;

use App\Support\Rest\TableMeta;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

/** Stock leaves the warehouse on courier pickup; Trash orders that never went out can be deleted for good. */
class OrderStockTest extends TestCase
{
    use RefreshDatabase;

    private string $cust;

    private string $prod;

    private string $variant;

    protected function setUp(): void
    {
        parent::setUp();
        TableMeta::flush();
        DB::table('storefront_revision')->insert(['id' => 1, 'rev' => 1]);
        $this->cust = (string) Str::uuid();
        $this->prod = (string) Str::uuid();
        $this->variant = (string) Str::uuid();
        DB::table('customers')->insert(['id' => $this->cust, 'name' => 'Sebol', 'phone' => '01722442364', 'total_orders' => 3, 'cancelled_orders' => 1]);
        DB::table('products')->insert(['id' => $this->prod, 'name_en' => 'Rack', 'slug' => 'rack', 'price' => 2999]);
        // 8 left to sell: two orders below hold 2 units between them
        DB::table('product_variants')->insert(['id' => $this->variant, 'product_id' => $this->prod, 'stock' => 8]);
    }

    private function staff(string $role): array
    {
        $id = (string) Str::uuid();
        $email = $role.'-'.Str::random(6).'@zabely.com';
        DB::table('users')->insert(['id' => $id, 'email' => $email, 'password' => bcrypt('Secret123')]);
        DB::table('user_roles')->insert(['id' => (string) Str::uuid(), 'user_id' => $id, 'role' => $role]);
        $this->flushHeaders();
        $token = $this->postJson('/auth/v1/token?grant_type=password', ['email' => $email, 'password' => 'Secret123'])->json('access_token');
        $this->app['auth']->forgetGuards();

        return ['Authorization' => "Bearer $token"];
    }

    private function order(array $o = [], int $qty = 1): string
    {
        $id = (string) Str::uuid();
        DB::table('orders')->insert(array_merge(['id' => $id, 'customer_id' => $this->cust, 'customer_name' => 'Sebol',
            'customer_phone' => '01722442364', 'customer_address' => 'Sylhet', 'status' => 'pending'], $o));
        DB::table('order_items')->insert(['id' => (string) Str::uuid(), 'order_id' => $id, 'product_id' => $this->prod, 'product_name' => 'Rack',
            'product_price' => 2999, 'quantity' => $qty, 'total' => 2999 * $qty]);

        return $id;
    }

    private function stock(): int
    {
        return (int) DB::table('product_variants')->where('id', $this->variant)->value('stock');
    }

    public function test_cancel_before_pickup_gives_stock_back_once_and_pickup_marks_it_out(): void
    {
        $h = $this->staff('staff');
        $a = $this->order(['status' => 'confirmed'], 1);
        $b = $this->order(['status' => 'confirmed', 'consignment_id' => 'SF1', 'booking_status' => 'booked'], 1);
        $this->postJson('/rest/v1/rpc/admin_stock_held', [], $h)->assertExactJson([['variant_id' => $this->variant, 'held' => 2]]);

        // booked but not picked up: a cancel still gives the unit back, with a stock history row
        $this->patchJson("/rest/v1/orders?id=eq.$b", ['status' => 'cancelled'], $h)->assertNoContent();
        $this->assertSame(9, $this->stock());
        $this->assertNotNull(DB::table('orders')->where('id', $b)->value('stock_released_at'));
        $this->assertSame('order_cancelled', DB::table('stock_adjustments')->where('variant_id', $this->variant)->value('reason'));

        // courier pickup: nothing changes in stock (already off the sellable count), the unit is no longer held
        $this->patchJson("/rest/v1/orders?id=eq.$a", ['status' => 'shipped'], $h)->assertNoContent();
        $this->assertSame(9, $this->stock());
        $this->assertNotNull(DB::table('orders')->where('id', $a)->value('stock_out_at'));
        $this->postJson('/rest/v1/rpc/admin_stock_held', [], $h)->assertExactJson([]);

        // cancelled after pickup: no stock back here (receive-return does that)
        $this->patchJson("/rest/v1/orders?id=eq.$a", ['status' => 'cancelled'], $h)->assertNoContent();
        $this->assertSame(9, $this->stock());
    }

    public function test_incomplete_order_cancel_changes_no_stock(): void
    {
        $id = (string) Str::uuid();
        DB::table('orders')->insert(['id' => $id, 'customer_id' => $this->cust, 'customer_name' => 'S', 'customer_phone' => '01711111111',
            'customer_address' => 'x', 'status' => 'abandoned']);
        $this->patchJson("/rest/v1/orders?id=eq.$id", ['status' => 'cancelled'], $this->staff('staff'))->assertNoContent();
        $this->assertSame(8, $this->stock());
    }

    public function test_purge_rules_roles_and_stock(): void
    {
        $pending = $this->order(['is_deleted' => true], 2);                                                  // held: 2 back
        $cancelled = $this->order(['status' => 'cancelled', 'is_deleted' => true, 'stock_released_at' => now()]);
        $booked = $this->order(['status' => 'confirmed', 'consignment_id' => 'SF2', 'booking_status' => 'booked', 'is_deleted' => true]);
        $wentOut = $this->order(['status' => 'cancelled', 'is_deleted' => true, 'consignment_id' => 'SF3', 'stock_out_at' => now()]);
        $notTrash = $this->order(['status' => 'pending']);
        $paid = $this->order(['status' => 'cancelled', 'is_deleted' => true, 'stock_released_at' => now()]);
        DB::table('order_advance_payments')->insert(['id' => (string) Str::uuid(), 'order_id' => $paid, 'required_amount' => 100, 'verification_status' => 'verified']);
        $ids = [$pending, $cancelled, $booked, $wentOut, $notTrash, $paid];

        $this->postJson('/rest/v1/rpc/admin_purge_orders', ['_order_ids' => $ids], $this->staff('staff'))->assertStatus(403);
        $this->postJson('/rest/v1/rpc/admin_purge_orders', ['_order_ids' => $ids], $this->staff('support'))->assertStatus(403);

        $res = $this->postJson('/rest/v1/rpc/admin_purge_orders', ['_order_ids' => $ids], $this->staff('manager'))->assertOk()->json();
        $this->assertEqualsCanonicalizing([$pending, $cancelled], array_column($res['deleted'], 'id'));
        $reasons = array_column($res['skipped'], 'reason', 'id');
        $this->assertSame(['cancel_first', 'went_out', 'not_in_trash', 'has_payment'], [$reasons[$booked], $reasons[$wentOut], $reasons[$notTrash], $reasons[$paid]]);

        $this->assertSame(10, $this->stock());                                     // the pending order's 2 units came back
        $this->assertSame(0, DB::table('orders')->whereIn('id', [$pending, $cancelled])->count());
        $this->assertSame(0, DB::table('order_items')->whereIn('order_id', [$pending, $cancelled])->count());
        $this->assertSame(2, DB::table('activity_logs')->where('action', 'order_purged')->count());
        // customer history stays for fraud checks
        $this->assertSame([3, 1], array_values((array) DB::table('customers')->where('id', $this->cust)->first(['total_orders', 'cancelled_orders'])));

        // REST delete stays refused
        $this->deleteJson("/rest/v1/orders?id=eq.$notTrash", [], $this->staff('super_admin'))->assertStatus(403);
    }

    public function test_staff_item_edits_move_stock_with_a_history_row(): void
    {
        $h = $this->staff('staff');
        $id = $this->order(['status' => 'confirmed'], 1); // 8 in stock, as if 1 already taken
        $this->postJson('/rest/v1/rpc/admin_add_order_item', ['_order_id' => $id, '_product_id' => $this->prod, '_size' => '', '_color' => '', '_quantity' => 2], $h)->assertOk();
        $this->assertSame(6, $this->stock());
        $this->assertSame('order_item_added', DB::table('stock_adjustments')->where('variant_id', $this->variant)->value('reason'));
        $this->assertSame(1, DB::table('order_items')->where('order_id', $id)->where('quantity', 2)->count());

        $this->postJson('/rest/v1/rpc/admin_add_order_item', ['_order_id' => $id, '_product_id' => $this->prod, '_quantity' => 50], $h)->assertStatus(400);
        $this->assertSame(6, $this->stock());

        $item = DB::table('order_items')->where('order_id', $id)->where('quantity', 2)->value('id');
        $this->postJson('/rest/v1/rpc/admin_remove_order_item', ['_order_id' => $id, '_item_id' => $item], $h)->assertOk();
        $this->assertSame(8, $this->stock());
        $this->assertSame(['order_item_added', 'order_item_removed'], DB::table('stock_adjustments')->orderBy('created_at')->pluck('reason')->all());

        // a booked order cannot be edited any more
        DB::table('orders')->where('id', $id)->update(['consignment_id' => 'X1']);
        $this->postJson('/rest/v1/rpc/admin_add_order_item', ['_order_id' => $id, '_product_id' => $this->prod, '_quantity' => 1], $h)->assertStatus(400);
    }

    public function test_staff_made_order_reserves_stock_once_and_refuses_when_short(): void
    {
        $h = $this->staff('staff');
        $id = $this->order(['status' => 'confirmed'], 3);
        $this->postJson('/rest/v1/rpc/admin_reserve_order_stock', ['_order_id' => $id], $h)->assertOk()->assertJson(['units' => 3]);
        $this->assertSame(5, $this->stock());
        $this->postJson('/rest/v1/rpc/admin_reserve_order_stock', ['_order_id' => $id], $h)->assertStatus(400);
        $this->assertSame(5, $this->stock());

        $big = $this->order(['status' => 'confirmed'], 9);
        $this->postJson('/rest/v1/rpc/admin_reserve_order_stock', ['_order_id' => $big], $h)->assertStatus(400);
        $this->assertSame(5, $this->stock());
    }

    public function test_stock_flow_counts_in_transit_and_returns_not_yet_received(): void
    {
        $h = $this->staff('staff');
        $this->order(['status' => 'shipped', 'stock_out_at' => now()], 2);
        $this->order(['status' => 'returned', 'stock_out_at' => now()], 1);
        $this->order(['status' => 'returned', 'stock_out_at' => now(), 'return_status' => 'inspected'], 4);
        $this->order(['status' => 'cancelled', 'stock_out_at' => now(), 'consignment_id' => 'C1'], 1);
        $this->order(['status' => 'delivered', 'stock_out_at' => now()], 5);
        $this->postJson('/rest/v1/rpc/admin_stock_flow', [], $h)->assertExactJson([['variant_id' => $this->variant, 'held' => 0, 'held_pending' => 0, 'held_confirmed' => 0, 'in_transit' => 2, 'awaiting_return' => 2]]);
    }

    public function test_stock_orders_lists_the_orders_behind_each_number(): void
    {
        $h = $this->staff('staff');
        $p = $this->order(['status' => 'pending'], 2);
        $c = $this->order(['status' => 'confirmed'], 1);
        $t = $this->order(['status' => 'shipped', 'stock_out_at' => now()], 3);
        $r = $this->order(['status' => 'returned', 'stock_out_at' => now()], 1);
        $this->order(['status' => 'delivered', 'stock_out_at' => now()], 4);
        $ids = fn (string $kind) => collect($this->postJson('/rest/v1/rpc/admin_stock_orders', ['_variant_id' => $this->variant, '_kind' => $kind], $h)->assertOk()->json())->pluck('order_id')->sort()->values()->all();
        $this->assertSame(collect([$p, $c])->sort()->values()->all(), $ids('held'));
        $this->assertSame([$t], $ids('in_transit'));
        $this->assertSame([$r], $ids('returning'));
    }

    public function test_trashing_gives_stock_back_and_restoring_takes_it_again(): void
    {
        $h = $this->staff('staff');
        // the helper inserts orders directly (stock untouched): the 3 units are "held" out of the 8 on the books
        $a = $this->order(['status' => 'pending'], 3);

        $this->patchJson("/rest/v1/orders?id=eq.$a", ['is_deleted' => true], $h)->assertNoContent();
        $this->assertSame(11, $this->stock());
        $this->assertSame('order_trashed', DB::table('stock_adjustments')->where('variant_id', $this->variant)->orderByDesc('created_at')->value('reason'));
        $this->postJson('/rest/v1/rpc/admin_stock_held', [], $h)->assertExactJson([]);

        // not enough left: restore is refused and nothing changes
        DB::table('product_variants')->where('id', $this->variant)->update(['stock' => 2]);
        $this->patchJson("/rest/v1/orders?id=eq.$a", ['is_deleted' => false], $h)->assertStatus(400);
        $this->assertSame(2, $this->stock());
        $this->assertSame(1, (int) DB::table('orders')->where('id', $a)->value('is_deleted'));

        DB::table('product_variants')->where('id', $this->variant)->update(['stock' => 10]);
        $this->patchJson("/rest/v1/orders?id=eq.$a", ['is_deleted' => false], $h)->assertNoContent();
        $this->assertSame(7, $this->stock());
        $this->assertNull(DB::table('orders')->where('id', $a)->value('stock_released_at'));
        $this->postJson('/rest/v1/rpc/admin_stock_held', [], $h)->assertExactJson([['variant_id' => $this->variant, 'held' => 3]]);
    }
}
