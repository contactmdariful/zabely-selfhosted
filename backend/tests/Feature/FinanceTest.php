<?php

namespace Tests\Feature;

use App\Support\Rest\TableMeta;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

/** Profit counted on delivery with real courier charges; courier statement import; webhook charges. */
class FinanceTest extends TestCase
{
    use RefreshDatabase;

    private string $cust;

    private string $prod;

    protected function setUp(): void
    {
        parent::setUp();
        TableMeta::flush();
        DB::table('storefront_revision')->insert(['id' => 1, 'rev' => 1]);
        $this->cust = (string) Str::uuid();
        $this->prod = (string) Str::uuid();
        DB::table('customers')->insert(['id' => $this->cust, 'name' => 'A', 'phone' => '01722442364']);
        DB::table('products')->insert(['id' => $this->prod, 'name_en' => 'Rack', 'slug' => 'rack', 'price' => 2999, 'cost_price' => 2200, 'extra_cost' => 150]);
    }

    private function admin(): array
    {
        $id = (string) Str::uuid();
        $email = 'fin-'.Str::random(6).'@zabely.com';
        DB::table('users')->insert(['id' => $id, 'email' => $email, 'password' => bcrypt('Secret123')]);
        DB::table('user_roles')->insert(['id' => (string) Str::uuid(), 'user_id' => $id, 'role' => 'super_admin']);
        $this->flushHeaders();
        $token = $this->postJson('/auth/v1/token?grant_type=password', ['email' => $email, 'password' => 'Secret123'])->json('access_token');
        $this->app['auth']->forgetGuards();

        return ['Authorization' => "Bearer $token"];
    }

    private function order(array $o, int $qty = 1): string
    {
        $id = (string) Str::uuid();
        DB::table('orders')->insert(array_merge(['id' => $id, 'customer_id' => $this->cust, 'customer_name' => 'A', 'customer_phone' => '01722442364',
            'customer_address' => 'Khulna', 'status' => 'pending', 'subtotal' => 2999 * $qty, 'shipping_cost' => 0, 'total' => 2999 * $qty,
            'shipping_zone' => 'outside_dhaka'], $o));
        // Through the hook: cost and extra cost come from the product.
        \App\Support\Db\Rows::insert('order_items', ['order_id' => $id, 'product_id' => $this->prod, 'product_name' => 'Rack', 'product_price' => 2999,
            'quantity' => $qty, 'total' => 2999 * $qty]);

        return $id;
    }

    public function test_items_keep_cost_and_extra_cost_and_delivery_sets_delivered_at(): void
    {
        $id = $this->order(['status' => 'shipped']);
        $item = DB::table('order_items')->where('order_id', $id)->first();
        $this->assertSame(['2200.00', '150.00'], [(string) $item->cost_price, (string) $item->extra_cost]);
        $old = (array) DB::table('orders')->where('id', $id)->first();
        \App\Support\Db\Rows::updateOne('orders', $old, ['status' => 'delivered']);
        $this->assertNotNull(DB::table('orders')->where('id', $id)->value('delivered_at'));
    }

    public function test_report_counts_only_delivered_with_real_charges_and_returns_as_loss(): void
    {
        $today = now('Asia/Dhaka')->toDateString();
        $now = now('UTC')->format('Y-m-d H:i:s');
        // Free delivery, courier took 175 (statement), COD 1% = 29.99.
        $this->order(['status' => 'delivered', 'delivered_at' => $now, 'courier_charge' => 175, 'cod_charge' => 29.99, 'courier_charge_source' => 'statement']);
        // Customer paid 130, courier charge unknown → estimate 175 outside Dhaka, COD 1% of 3129.
        $this->order(['status' => 'delivered', 'delivered_at' => $now, 'shipping_cost' => 130, 'total' => 3129]);
        // Returned: courier charge 175 lost + extra cost 150.
        $this->order(['status' => 'returned', 'courier_charge' => 175, 'updated_at' => $now]);
        // Still on the way: not earned.
        $this->order(['status' => 'shipped']);
        $this->order(['status' => 'confirmed']);
        $this->order(['status' => 'pending']);

        $r = $this->postJson('/rest/v1/rpc/admin_finance_report', ['_from' => $today, '_to' => $today], $this->admin())->assertOk()->json();
        $this->assertSame(2, $r['delivered_orders']);
        $this->assertEquals(5998, $r['sales']);
        $this->assertEquals(130, $r['customer_shipping']);
        $this->assertEquals(4400, $r['goods_cost']);
        $this->assertEquals(300, $r['extra_cost']);
        $this->assertEquals(350, $r['courier_charge']);
        $this->assertEquals(220, $r['delivery_gap']);
        $this->assertEquals(round(29.99 + 31.29, 2), $r['cod_charge']);
        // 2999−2200−150−175−29.99 = 444.01 ; 2999+130−2200−150−175−31.29 = 572.71
        $this->assertEquals(1016.72, $r['order_profit']);
        $this->assertSame(1, $r['returned_orders']);
        $this->assertEquals(-325, $r['return_loss']);
        $this->assertEquals(691.72, $r['net_profit']);
        $this->assertSame(1, $r['estimated_courier_orders']);
        $this->assertSame(2, $r['pipeline_orders']);
        $this->assertEquals(5998, $r['pipeline_value']);
    }

    public function test_staff_can_type_the_courier_charge_and_customers_cannot_see_accounts(): void
    {
        $id = $this->order(['status' => 'delivered', 'delivered_at' => now('UTC')->format('Y-m-d H:i:s')]);
        $this->postJson('/rest/v1/rpc/staff_set_courier_charge', ['_order_id' => $id, '_courier_charge' => 190], $this->admin())
            ->assertOk()->assertJsonPath('courier_charge', 190.0)->assertJsonPath('courier_charge_source', 'manual');
        $this->postJson('/rest/v1/rpc/staff_set_courier_charge', ['_order_id' => $id, '_courier_charge' => -5], $this->admin())->assertStatus(400);
        $this->flushHeaders();
        $this->app['auth']->forgetGuards();
        $this->postJson('/rest/v1/rpc/admin_finance_report', [], ['apikey' => 'pk'])->assertStatus(401);
        // extra_cost is staff-only like cost_price.
        $this->getJson('/rest/v1/products?select=*', ['apikey' => 'pk'])->assertOk()->assertJsonMissingPath('0.extra_cost')->assertJsonMissingPath('0.cost_price');
    }

    public function test_courier_statement_preview_and_apply(): void
    {
        $a = $this->order(['status' => 'delivered', 'consignment_id' => '320982074']);
        $b = $this->order(['status' => 'shipped', 'consignment_id' => '323188471']);
        $csv = "Created At,Order ID,Tracking Code,Invoice,Delivery Status,COD Amount,Shipping Charge,COD Charge,Payment Status,Delivery Time\n"
            ."2026-11-15,320982074,SFR1,$a,Delivered,2999,175,29.99,Paid,2026-11-28 01:23:07 pm\n"
            ."2026-11-20,323188471,SFR2,,Delivered,3300,195,33,Paid,2026-11-28 07:06:33 pm\n"
            ."2026-11-21,999999,SFR3,,Delivered,100,80,1,Paid,\n";
        $body = ['file_name' => '2026-12-01-payment-SFC-33571260.csv', 'file_base64' => base64_encode($csv)];
        $h = $this->admin();
        $p = $this->postJson('/functions/v1/courier-statement', $body + ['action' => 'preview'], $h)->assertOk()->json();
        $this->assertSame([3, 2, 'SFC-33571260'], [$p['rows'], $p['matched'], $p['payment_ref']]);
        $this->assertCount(1, $p['unmatched']);
        $this->assertNotNull(collect($p['orders'])->firstWhere('order_id', $b)['status_mismatch']);
        $this->assertNull(DB::table('orders')->where('id', $a)->value('courier_charge'));

        $this->postJson('/functions/v1/courier-statement', $body + ['action' => 'apply'], $h)->assertOk()->assertJsonPath('applied', 2);
        $o = DB::table('orders')->where('id', $a)->first();
        $this->assertSame(['175.00', '29.99', '2999.00', 'statement', 'SFC-33571260', 'delivered'],
            [(string) $o->courier_charge, (string) $o->cod_charge, (string) $o->cod_collected, $o->courier_charge_source, $o->courier_payment_ref, $o->status]);
        $this->assertNotNull($o->courier_paid_at);
        $this->assertStringStartsWith('2026-11-28 07:23:07', (string) $o->delivered_at);
        $this->assertSame('shipped', DB::table('orders')->where('id', $b)->value('status'));
    }

    public function test_statement_reads_an_xlsx_file(): void
    {
        $a = $this->order(['status' => 'delivered', 'consignment_id' => '325727078']);
        $zip = new \ZipArchive;
        $tmp = tempnam(sys_get_temp_dir(), 'x');
        $zip->open($tmp, \ZipArchive::OVERWRITE);
        $zip->addFromString('xl/sharedStrings.xml', '<?xml version="1.0"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            .'<si><t>Order ID</t></si><si><t>Shipping Charge</t></si><si><t>COD Charge</t></si><si><t>COD Amount</t></si><si><t>Delivery Status</t></si><si><t>Delivered</t></si></sst>');
        $zip->addFromString('xl/worksheets/sheet1.xml', '<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'
            .'<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c><c r="D1" t="s"><v>3</v></c><c r="E1" t="s"><v>4</v></c></row>'
            .'<row r="2"><c r="A2"><v>325727078</v></c><c r="B2"><v>175</v></c><c r="C2"><v>29.99</v></c><c r="D2"><v>2999</v></c><c r="E2" t="s"><v>5</v></c></row>'
            .'</sheetData></worksheet>');
        $zip->close();
        $body = ['action' => 'apply', 'file_name' => 'pay.xlsx', 'file_base64' => base64_encode(file_get_contents($tmp))];
        @unlink($tmp);
        $this->postJson('/functions/v1/courier-statement', $body, $this->admin())->assertOk()->assertJsonPath('applied', 1);
        $this->assertSame('175.00', (string) DB::table('orders')->where('id', $a)->value('courier_charge'));
    }
}
