<?php

namespace App\Http\Controllers\Concerns;

use App\Support\Rest\Policy;
use App\Support\Rest\QueryRunner;
use App\Support\Rest\RestRequest;
use Illuminate\Support\Facades\Cache;

/** Shared by the pages Laravel serves itself (home, product): the app shell, public reads, a page's code files. */
trait ServesAppShell
{
    /** The built app shell (never a prerendered snapshot of another page). */
    protected function shell(): ?string
    {
        foreach (['__app-shell.html', 'index.html'] as $file) {
            $path = public_path($file);
            if (is_file($path)) {
                $html = (string) file_get_contents($path);
                if ($file === 'index.html' && str_contains($html, 'data-prerendered')) {
                    continue;
                }

                return $html;
            }
        }

        return null;
    }

    /** An anonymous /rest/v1 read (same access rules and response shape as the app's own request). */
    protected function read(string $table, array $query): array
    {
        $req = RestRequest::fromQueryString(http_build_query($query, '', '&', PHP_QUERY_RFC3986));
        $runner = new QueryRunner(new Policy(null), $req);

        return $runner->read($table, RestRequest::parseSelect($req->select), false)['rows'];
    }

    /** A lazy page's own code files (by its manifest name), minus what the entry already loads. */
    protected function pageChunks(string $name): array
    {
        return Cache::remember('page-chunks:'.$name.':'.@filemtime(public_path('.vite/manifest.json')), 3600, function () use ($name) {
            $manifest = json_decode((string) @file_get_contents(public_path('.vite/manifest.json')), true);
            if (! is_array($manifest)) {
                return [];
            }
            $key = null;
            foreach ($manifest as $k => $m) {
                if (($m['name'] ?? '') === $name && ! empty($m['isDynamicEntry'])) {
                    $key = $k;
                    break;
                }
            }
            if ($key === null || ! isset($manifest[$key]['file'])) {
                return [];
            }
            $entryImports = [];
            foreach ($manifest as $m) {
                if (! empty($m['isEntry'])) {
                    $entryImports = array_merge($entryImports, [$m['file']], array_map(fn ($k) => $manifest[$k]['file'] ?? '', $m['imports'] ?? []));
                }
            }
            $files = [$manifest[$key]['file']];
            foreach ($manifest[$key]['imports'] ?? [] as $k) {
                if (isset($manifest[$k]['file'])) {
                    $files[] = $manifest[$k]['file'];
                }
            }

            return array_values(array_diff(array_unique($files), $entryImports));
        });
    }

    /** A deploy-made first-screen snapshot, only while its basis still equals today's data. */
    protected function snapshotFile(string $file, array $basis): ?string
    {
        $path = public_path('__snapshots/'.$file);
        if (! is_file($path)) {
            return null;
        }
        $snap = json_decode((string) file_get_contents($path), true);
        if (! is_array($snap) || ! is_string($snap['html'] ?? null) || ! is_array($snap['basis'] ?? null)) {
            return null;
        }
        $now = json_decode(json_encode($basis, JSON_PRESERVE_ZERO_FRACTION), true);

        return $snap['basis'] == $now ? $snap['html'] : null;
    }

    /** Puts a tag right after <meta charset> so its download starts before CSS and app code. */
    protected function afterCharset(string $html, string $tag): string
    {
        if ($tag !== '' && preg_match('/<meta charset="[^"]*"\s*\/?>/i', $html, $m, PREG_OFFSET_CAPTURE)) {
            $at = $m[0][1] + strlen($m[0][0]);

            return substr($html, 0, $at).$tag.substr($html, $at);
        }

        return $html;
    }
}
