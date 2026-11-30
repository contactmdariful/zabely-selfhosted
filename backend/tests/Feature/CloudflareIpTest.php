<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class CloudflareIpTest extends TestCase
{
    public function test_visitor_ip_comes_from_cloudflare_only_when_trusted(): void
    {
        Route::get('/__ip', fn (\Illuminate\Http\Request $r) => $r->ip());
        $h = ['CF-Connecting-IP' => '103.10.20.30'];
        config(['services.trust_cloudflare' => false]);
        $this->get('/__ip', $h)->assertSee('127.0.0.1');
        config(['services.trust_cloudflare' => true]);
        $this->get('/__ip', $h)->assertSee('103.10.20.30');
        $this->get('/__ip', ['CF-Connecting-IP' => 'not-an-ip'])->assertSee('127.0.0.1');
    }
}
