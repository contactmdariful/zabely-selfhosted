<?php

// Builds resources/geo/v4.bin and v6.bin (country by IP) from the five regional internet registries'
// public "delegated" statistics files given as arguments. Records are fixed-size and sorted for
// binary search by App\Support\Geo\GeoCountry:
//   v4: start(4) end(4) cc(2)    v6: start(16) end(16) cc(2)
$v4 = [];
$v6 = [];
foreach (array_slice($argv, 1) as $file) {
    foreach (file($file, FILE_IGNORE_NEW_LINES) as $line) {
        $p = explode('|', $line);
        if (count($p) < 7 || ! in_array($p[2], ['ipv4', 'ipv6'], true) || ! preg_match('/^[A-Z]{2}$/', $p[1])
            || ! in_array($p[6], ['allocated', 'assigned'], true)) {
            continue;
        }
        if ($p[2] === 'ipv4') {
            $s = ip2long($p[3]);
            if ($s === false) {
                continue;
            }
            $v4[] = [$s, $s + (int) $p[4] - 1, $p[1]];
        } else {
            $start = @inet_pton($p[3]);
            $len = (int) $p[4];
            if ($start === false || strlen($start) !== 16 || $len < 1 || $len > 128) {
                continue;
            }
            $end = '';
            for ($i = 0; $i < 16; $i++) {
                $bits = max(0, min(8, $len - $i * 8)); // network bits in this byte
                $end .= chr(ord($start[$i]) | (0xFF >> $bits));
            }
            $v6[] = [$start, $end, $p[1]];
        }
    }
}
usort($v4, fn ($a, $b) => $a[0] <=> $b[0]);
usort($v6, fn ($a, $b) => strcmp($a[0], $b[0]));
$merged = [];
foreach ($v4 as $r) {
    $k = count($merged) - 1;
    if ($k >= 0 && $merged[$k][2] === $r[2] && $r[0] <= $merged[$k][1] + 1) {
        $merged[$k][1] = max($merged[$k][1], $r[1]);
    } else {
        $merged[] = $r;
    }
}
$out4 = '';
foreach ($merged as [$s, $e, $c]) {
    $out4 .= pack('NN', $s, $e).$c;
}
$out6 = '';
foreach ($v6 as [$s, $e, $c]) {
    $out6 .= $s.$e.$c;
}
$dir = __DIR__.'/../resources/geo';
@mkdir($dir, 0755, true);
file_put_contents("$dir/v4.bin", $out4);
file_put_contents("$dir/v6.bin", $out6);
fwrite(STDOUT, sprintf("geo: %d IPv4 ranges, %d IPv6 ranges\n", count($merged), count($v6)));
if (count($merged) < (getenv("GEO_MIN")!==false?0:50000) || count($v6) < (getenv("GEO_MIN")!==false?0:20000)) {
    fwrite(STDERR, "geo: too few ranges, refusing\n");
    exit(1);
}
