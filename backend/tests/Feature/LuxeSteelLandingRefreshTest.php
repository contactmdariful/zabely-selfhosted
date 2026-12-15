<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

/** The owner-approved LuxeSteel landing redesign (migration 2026_12_16_000100) swaps only the page content, keeps history, runs once. */
class LuxeSteelLandingRefreshTest extends TestCase
{
    use RefreshDatabase;

    private function page(string $slug, string $content, ?string $deleted = null): string
    {
        $id = (string) Str::uuid();
        DB::table('landing_pages')->insert([
            'id' => $id, 'slug' => $slug, 'title' => 'Shoe rack', 'product_id' => null, 'template_key' => 'luxesteel', 'mode' => 'builder',
            'status' => 'published', 'content' => $content, 'seo_title' => 'Keep me', 'deleted_at' => $deleted,
            'created_at' => '2026-12-14 10:00:00', 'updated_at' => '2026-12-14 10:00:00',
        ]);

        return $id;
    }

    public function test_replaces_content_keeps_other_fields_and_saves_the_old_version(): void
    {
        $old = '{"v":2,"theme":{},"sections":[{"id":"old"}]}';
        $id = $this->page('shoe-organizer-rack', $old);
        $migration = require database_path('migrations/2026_12_16_000100_refresh_luxesteel_landing_page.php');
        $migration->up();

        $row = DB::table('landing_pages')->where('id', $id)->first();
        $content = json_decode($row->content, true);
        $this->assertSame(2, $content['v']);
        $this->assertStringContainsString('"deco":"hero"', $row->content);
        $this->assertSame('countdown', $content['sections'][0]['columns'][0]['widgets'][0]['type']);
        $this->assertSame('Keep me', $row->seo_title);
        $this->assertSame('published', $row->status);
        $this->assertSame('luxesteel', $row->template_key);
        $this->assertSame(2, DB::table('landing_page_revisions')->where('page_id', $id)->count());
        $this->assertTrue(DB::table('landing_page_revisions')->where('page_id', $id)->where('content', $old)->exists());

        // Second run changes nothing (the owner may have edited the new design by then).
        DB::table('landing_pages')->where('id', $id)->update(['content' => $row->content.' ']);
        $migration->up();
        $this->assertSame($row->content.' ', DB::table('landing_pages')->where('id', $id)->value('content'));
        $this->assertSame(2, DB::table('landing_page_revisions')->where('page_id', $id)->count());
    }

    public function test_skips_a_missing_or_trashed_page_and_other_pages(): void
    {
        $other = $this->page('other-page', '{"v":2,"sections":[]}');
        $trashed = $this->page('shoe-organizer-rack', '{"v":2,"sections":[]}', '2026-12-15 00:00:00');
        $migration = require database_path('migrations/2026_12_16_000100_refresh_luxesteel_landing_page.php');
        $migration->up();

        $this->assertSame('{"v":2,"sections":[]}', DB::table('landing_pages')->where('id', $other)->value('content'));
        $this->assertSame('{"v":2,"sections":[]}', DB::table('landing_pages')->where('id', $trashed)->value('content'));
        $this->assertSame(0, DB::table('landing_page_revisions')->count());
    }
}
