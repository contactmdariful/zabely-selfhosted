<?php

namespace App\Http\Controllers;

use App\Functions\LandingPages;
use Illuminate\Support\Facades\DB;
use Throwable;

/**
 * /lp/{slug}: the app shell, with the landing page's product handed to the early Meta script (window.__zbView), so
 * PageView and ViewContent go out while the HTML is still parsing, exactly like a product page, and the ad click's
 * _fbc cookie is set by the server. The page itself is still loaded by the app.
 */
class LandingPageController extends Controller
{
    use Concerns\ServesAppShell;

    public function show(string $slug): \Symfony\Component\HttpFoundation\Response
    {
        $shell = $this->shell();
        if ($shell === null) {
            abort(404);
        }
        $html = $shell;
        try {
            $page = DB::table('landing_pages')->where('slug', $slug)->first();
            $view = null;
            if ($page && LandingPages::isLive($page) && $page->product_id) {
                $p = DB::table('products')->where('id', $page->product_id)->first(['id', 'name_en', 'price']);
                if ($p) {
                    $view = ['id' => (string) $p->id, 'name' => (string) ($p->name_en ?? ''), 'price' => (float) $p->price, 'path' => '/lp/'.rawurlencode($slug)];
                }
            }
            $html = $this->withTheme($this->withTrackingHints($shell, $view));
        } catch (Throwable $e) {
            report($e);
            $html = $shell;
        }

        return $this->withClickCookie(response($html, 200, ['Content-Type' => 'text/html; charset=UTF-8', 'Cache-Control' => 'no-cache']));
    }
}
