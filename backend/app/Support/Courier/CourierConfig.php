<?php

namespace App\Support\Courier;

/** Credentials + extra settings of one courier row, in the shape CourierApi expects. */
final class CourierConfig
{
    /** @return array{api_key: ?string, api_secret: ?string, x: array<string, mixed>} */
    public static function fromRow(?object $row): array
    {
        $x = [];
        $raw = $row->config ?? null;
        if (is_string($raw) && $raw !== '') {
            $d = json_decode($raw, true);
            $x = is_array($d) && ! array_is_list($d) ? $d : [];
        } elseif (is_array($raw)) {
            $x = $raw;
        }

        return ['api_key' => $row->api_key ?? null, 'api_secret' => $row->api_secret ?? null, 'x' => $x];
    }

    public static function sandbox(array $x): bool
    {
        return filter_var($x['sandbox'] ?? false, FILTER_VALIDATE_BOOLEAN);
    }

    public static function str(array $x, string $key): string
    {
        $v = $x[$key] ?? null;

        return is_scalar($v) ? trim((string) $v) : '';
    }
}
