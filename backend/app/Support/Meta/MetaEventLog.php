<?php

namespace App\Support\Meta;

use Illuminate\Support\Facades\DB;

/** Best-effort record of what went to Meta and what Meta answered (Admin → Meta events). Never throws. */
final class MetaEventLog
{
    /** @param list<array> $events Conversions API events as sent */
    public static function write(array $events, string $source, string $status): void
    {
        try {
            $now = now('UTC')->format('Y-m-d H:i:s.u');
            $rows = [];
            foreach ($events as $e) {
                $url = is_string($e['event_source_url'] ?? null) ? (string) parse_url($e['event_source_url'], PHP_URL_PATH) : null;
                $rows[] = [
                    'event_name' => substr((string) ($e['event_name'] ?? '?'), 0, 64),
                    'event_id' => isset($e['event_id']) ? substr((string) $e['event_id'], 0, 128) : null,
                    'source' => $source,
                    'url' => $url !== null ? substr($url, 0, 512) : null,
                    'status' => substr($status, 0, 20),
                    'created_at' => $now,
                ];
            }
            foreach (array_chunk($rows, 200) as $chunk) {
                DB::table('meta_event_log')->insert($chunk);
            }
        } catch (\Throwable) {
            // monitoring only
        }
    }

    public static function prune(int $days = 30): int
    {
        return DB::table('meta_event_log')->where('created_at', '<', now('UTC')->subDays($days)->format('Y-m-d H:i:s'))->delete();
    }
}
