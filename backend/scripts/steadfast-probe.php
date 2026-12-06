<?php
// Read-only: which visitor IP does the server see? (masked to /16)
use Illuminate\Support\Facades\DB;
$m = fn ($ip) => $ip ? preg_replace('/^(\d+\.\d+)\.\d+\.\d+$/', '$1.x.x', preg_replace('/^([0-9a-f]+:[0-9a-f]+):.*$/i', '$1:…', $ip)) : null;
echo "trust_cloudflare=".var_export(config('services.trust_cloudflare'), true)."\n";
$ips = DB::table('orders')->where('created_at', '>=', now()->subDays(7))->whereNotNull('ip_address')->pluck('ip_address');
echo "orders 7d: ".count($ips)." distinct=".count($ips->unique())."\n";
foreach ($ips->countBy()->sortDesc()->take(5) as $ip => $n) echo "  ".$m($ip)." x$n\n";
foreach (['meta_event_logs', 'meta_capi_logs', 'meta_event_queue'] as $t) if (DB::getSchemaBuilder()->hasTable($t)) echo "$t cols: ".implode(',', DB::getSchemaBuilder()->getColumnListing($t))."\n";
echo "server: ".gethostname()."\n";
echo "headers seen: ".json_encode(array_keys(array_filter($_SERVER, fn($k)=>str_starts_with($k,'HTTP_X')||str_starts_with($k,'HTTP_CF'), ARRAY_FILTER_USE_KEY)))."\n";
