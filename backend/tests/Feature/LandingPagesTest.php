<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class LandingPagesTest extends TestCase
{
    use RefreshDatabase;

    private function staff(): array
    {
        $id = (string) Str::uuid();
        $email = 'admin-'.Str::random(6).'@zabely.com';
        DB::table('users')->insert(['id' => $id, 'email' => $email, 'password' => bcrypt('Secret123')]);
        DB::table('user_roles')->insert(['id' => (string) Str::uuid(), 'user_id' => $id, 'role' => 'admin']);
        $t = $this->postJson('/auth/v1/token?grant_type=password', ['email' => $email, 'password' => 'Secret123'])->json('access_token');
        $this->app['auth']->forgetGuards();

        return ['Authorization' => 'Bearer '.$t];
    }

    private function lp(array $b, array $h = [])
    {
        $this->app['auth']->forgetGuards();

        return $this->postJson('/functions/v1/landing-pages', $b, $h);
    }

    public function test_drafts_are_staff_only_and_published_pages_show_only_public_product_fields(): void
    {
        $h = $this->staff();
        $p = (string) Str::uuid();
        DB::table('products')->insert(['id' => $p, 'name_en' => 'Honey', 'slug' => 'honey', 'price' => 900, 'cost_price' => 300, 'is_active' => 1]);
        DB::table('product_images')->insert(['id' => (string) Str::uuid(), 'product_id' => $p, 'image_url' => 'https://x/h.webp', 'sort_order' => 0]);

        $saved = $this->lp(['action' => 'save', 'title' => 'Honey page', 'slug' => 'honey-offer', 'product_id' => $p,
            'content' => ['blocks' => [['id' => 'a', 'type' => 'hero', 'props' => ['title' => 'মধু']]]]], $h)->assertOk()->json('page');
        $this->assertSame('draft', $saved['status']);

        $this->lp(['action' => 'get', 'slug' => 'honey-offer'])->assertStatus(404);
        $this->lp(['action' => 'get', 'slug' => 'honey-offer'], $h)->assertOk();

        $this->lp(['action' => 'save', 'id' => $saved['id'], 'title' => 'Honey page', 'slug' => 'honey-offer', 'product_id' => $p, 'status' => 'published',
            'content' => $saved['content']], $h)->assertOk();
        $r = $this->lp(['action' => 'get', 'slug' => 'honey-offer'])->assertOk();
        $this->assertSame('hero', $r->json('page.content.blocks.0.type'));
        $this->assertSame(900, (int) $r->json('product.price'));
        $this->assertArrayNotHasKey('cost_price', $r->json('product'));
        $this->assertStringNotContainsString('cost_price', $r->getContent());

        $this->lp(['action' => 'view', 'slug' => 'honey-offer'])->assertOk();
        $this->assertSame(1, (int) DB::table('landing_pages')->where('slug', 'honey-offer')->value('views'));
    }

    public function test_only_staff_can_change_pages_and_addresses_are_unique_and_safe(): void
    {
        $h = $this->staff();
        $this->lp(['action' => 'save', 'title' => 'x'])->assertStatus(401);
        $this->lp(['action' => 'list'])->assertStatus(401);

        $this->lp(['action' => 'save', 'title' => 'One', 'slug' => 'one'], $h)->assertOk();
        $this->lp(['action' => 'save', 'title' => 'Two', 'slug' => 'one'], $h)->assertStatus(409);
        $this->lp(['action' => 'save', 'title' => 'Admin', 'slug' => 'admin'], $h)->assertStatus(422);

        $id = DB::table('landing_pages')->where('slug', 'one')->value('id');
        $copy = $this->lp(['action' => 'duplicate', 'id' => $id], $h)->assertOk()->json('page');
        $this->assertSame('draft', $copy['status']);
        $this->assertCount(2, $this->lp(['action' => 'list'], $h)->json('pages'));
        $this->lp(['action' => 'delete', 'id' => $copy['id']], $h)->assertOk();
        $this->assertCount(1, $this->lp(['action' => 'list'], $h)->json('pages'));
    }
}
