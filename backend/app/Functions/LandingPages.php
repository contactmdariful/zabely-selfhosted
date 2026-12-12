<?php

namespace App\Functions;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Response;

/**
 * Landing pages (/functions/v1/landing-pages).
 *  - public:  get (published page by slug, plus its product), view (count a visit)
 *  - staff:   list, load, save, delete, duplicate (drafts are visible to staff only)
 * A page is a list of blocks (content JSON) or pasted HTML. Nothing here touches orders, tracking or the product itself.
 */
final class LandingPages extends EdgeFunction
{
    private const MAX_CONTENT = 600_000;

    private const MAX_HTML = 900_000;

    public function handle(Request $request, string $subpath): Response
    {
        if (! $request->isMethod('POST')) {
            return $this->json(['error' => 'Method not allowed'], 405);
        }
        try {
            $b = json_decode($request->getContent(), true, 512, JSON_THROW_ON_ERROR);
            $b = is_array($b) ? $b : [];
            $action = (string) ($b['action'] ?? '');

            if ($action === 'get') {
                return $this->get($request, (string) ($b['slug'] ?? ''));
            }
            if ($action === 'view') {
                return $this->view((string) ($b['slug'] ?? ''));
            }
            if ($deny = $this->denyUnlessStaff($request)) {
                return $deny;
            }

            return match ($action) {
                'list' => $this->json(['pages' => $this->list()]),
                'load' => $this->load((string) ($b['id'] ?? '')),
                'save' => $this->save($b),
                'delete' => $this->delete((string) ($b['id'] ?? '')),
                'duplicate' => $this->duplicate((string) ($b['id'] ?? '')),
                default => $this->json(['error' => 'Invalid action'], 400),
            };
        } catch (\Throwable $e) {
            Log::error('LANDING_PAGES_E01', ['error' => $e->getMessage()]);

            return $this->json(['error' => 'Internal server error'], 500);
        }
    }

    private function isStaff(Request $request): bool
    {
        $u = $request->user();

        return $u && array_intersect($u->access()->roles, self::STAFF_ROLES) !== [];
    }

    private function get(Request $request, string $slug): Response
    {
        $p = DB::table('landing_pages')->where('slug', $slug)->first();
        if (! $p || ($p->status !== 'published' && ! $this->isStaff($request))) {
            return $this->json(['error' => 'Not found'], 404);
        }

        return $this->json(['page' => $this->shape($p, true), 'product' => $this->product($p->product_id)]);
    }

    private function view(string $slug): Response
    {
        DB::table('landing_pages')->where('slug', $slug)->where('status', 'published')->increment('views');

        return $this->json(['ok' => true]);
    }

    /** Only what a visitor may see of the product: no cost, no stock counts, no staff fields. */
    private function product(?string $id): ?array
    {
        if (! $id) {
            return null;
        }
        $p = DB::table('products')->where('id', $id)->where('is_active', 1)->first();
        if (! $p) {
            return null;
        }
        $img = DB::table('product_images')->where('product_id', $id)->orderBy('sort_order')->limit(8)->pluck('image_url')->all();

        return [
            'id' => $p->id,
            'slug' => $p->slug ?? null,
            'name_en' => $p->name_en,
            'price' => (float) $p->price,
            'compare_price' => $p->compare_price !== null ? (float) $p->compare_price : null,
            'quantity_tiers' => is_string($p->quantity_tiers ?? null) ? json_decode($p->quantity_tiers, true) : ($p->quantity_tiers ?? []),
            'images' => $img,
            'in_stock' => true,
        ];
    }

    private function shape(object $p, bool $full): array
    {
        $out = [
            'id' => $p->id, 'slug' => $p->slug, 'title' => $p->title, 'product_id' => $p->product_id,
            'template_key' => $p->template_key, 'mode' => $p->mode, 'status' => $p->status,
            'seo_title' => $p->seo_title, 'seo_description' => $p->seo_description, 'og_image' => $p->og_image,
            'noindex' => (bool) $p->noindex, 'views' => (int) $p->views, 'updated_at' => $p->updated_at,
        ];
        if ($full) {
            $c = $p->content;
            $out['content'] = is_string($c) ? (json_decode($c, true) ?: new \stdClass) : ($c ?? new \stdClass);
            $out['custom_html'] = $p->custom_html;
        }

        return $out;
    }

    private function list(): array
    {
        return DB::table('landing_pages')->orderByDesc('updated_at')->get()->map(fn ($p) => $this->shape($p, false))->all();
    }

    private function load(string $id): Response
    {
        $p = DB::table('landing_pages')->where('id', $id)->first();

        return $p ? $this->json(['page' => $this->shape($p, true)]) : $this->json(['error' => 'Not found'], 404);
    }

    private function save(array $b): Response
    {
        $title = trim((string) ($b['title'] ?? ''));
        if ($title === '' || mb_strlen($title) > 200) {
            return $this->json(['error' => 'Title is required'], 422);
        }
        $slug = Str::slug((string) ($b['slug'] ?? ''), '-') ?: Str::slug($title, '-');
        $slug = $slug !== '' ? substr($slug, 0, 120) : 'page-'.Str::lower(Str::random(6));
        $reserved = ['admin', 'shop', 'cart', 'checkout', 'account', 'product', 'api', 'functions', 'storage', 'lp'];
        if (in_array($slug, $reserved, true)) {
            return $this->json(['error' => 'This address is reserved'], 422);
        }
        $mode = ($b['mode'] ?? 'builder') === 'html' ? 'html' : 'builder';
        $status = ($b['status'] ?? 'draft') === 'published' ? 'published' : 'draft';
        $content = $b['content'] ?? new \stdClass;
        $contentJson = json_encode($content, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        $html = (string) ($b['custom_html'] ?? '');
        if (strlen($contentJson) > self::MAX_CONTENT || strlen($html) > self::MAX_HTML) {
            return $this->json(['error' => 'Page is too large'], 413);
        }
        $productId = ($b['product_id'] ?? null) ?: null;
        if ($productId && ! DB::table('products')->where('id', $productId)->exists()) {
            return $this->json(['error' => 'Product not found'], 422);
        }
        $now = now('UTC')->format('Y-m-d H:i:s');
        $row = [
            'slug' => $slug, 'title' => $title, 'product_id' => $productId,
            'template_key' => substr((string) ($b['template_key'] ?? 'classic'), 0, 40),
            'mode' => $mode, 'status' => $status, 'content' => $contentJson, 'custom_html' => $html !== '' ? $html : null,
            'seo_title' => substr((string) ($b['seo_title'] ?? ''), 0, 200) ?: null,
            'seo_description' => substr((string) ($b['seo_description'] ?? ''), 0, 400) ?: null,
            'og_image' => substr((string) ($b['og_image'] ?? ''), 0, 500) ?: null,
            'noindex' => ! empty($b['noindex']) ? 1 : 0, 'updated_at' => $now,
        ];
        $id = (string) ($b['id'] ?? '');
        $clash = DB::table('landing_pages')->where('slug', $slug)->when($id !== '', fn ($q) => $q->where('id', '!=', $id))->exists();
        if ($clash) {
            return $this->json(['error' => 'This address is already used by another page'], 409);
        }
        if ($id !== '' && DB::table('landing_pages')->where('id', $id)->exists()) {
            DB::table('landing_pages')->where('id', $id)->update($row);
        } else {
            $id = (string) Str::uuid();
            DB::table('landing_pages')->insert($row + ['id' => $id, 'created_at' => $now]);
        }

        return $this->load($id);
    }

    private function delete(string $id): Response
    {
        DB::table('landing_pages')->where('id', $id)->delete();

        return $this->json(['ok' => true]);
    }

    private function duplicate(string $id): Response
    {
        $p = DB::table('landing_pages')->where('id', $id)->first();
        if (! $p) {
            return $this->json(['error' => 'Not found'], 404);
        }
        $new = (array) $p;
        $new['id'] = (string) Str::uuid();
        $new['slug'] = substr($p->slug, 0, 100).'-copy-'.Str::lower(Str::random(4));
        $new['title'] = $p->title.' (copy)';
        $new['status'] = 'draft';
        $new['views'] = 0;
        $new['created_at'] = $new['updated_at'] = now('UTC')->format('Y-m-d H:i:s');
        DB::table('landing_pages')->insert($new);

        return $this->load($new['id']);
    }
}
