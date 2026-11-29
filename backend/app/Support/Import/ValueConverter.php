<?php

namespace App\Support\Import;

use DateTimeImmutable;
use DateTimeZone;
use InvalidArgumentException;

/**
 * Converts one Postgres value (as returned by PDO pgsql) to what MySQL stores.
 * Pure and side-effect free so it is unit-tested without a database.
 */
final class ValueConverter
{
    public function __construct(
        private readonly string $supabaseOrigin = '',
        private readonly ?string $storageBase = null,
    ) {}

    /**
     * @param  string  $mysqlType  type name from Schema::getColumns(), e.g. datetime, date, tinyint, json, decimal
     */
    public function convert(mixed $value, string $mysqlType): mixed
    {
        if ($value === null) {
            return null;
        }
        $type = strtolower($mysqlType);

        if ($type === 'tinyint' || $type === 'boolean' || $type === 'bool') {
            return $this->bool($value) ? 1 : 0;
        }
        if ($type === 'datetime' || $type === 'timestamp') {
            return $this->utcDateTime((string) $value);
        }
        if ($type === 'date') {
            return substr((string) $value, 0, 10);
        }
        if ($type === 'json') {
            $json = is_string($value) ? $value : json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            json_decode($json);
            if (json_last_error() !== JSON_ERROR_NONE) {
                throw new InvalidArgumentException('Invalid JSON value from Supabase');
            }

            return $this->rewriteStorage($json, true);
        }
        if (is_string($value)) {
            return $this->rewriteStorage($value, false);
        }

        return $value;
    }

    /** Postgres timestamptz text ("2026-11-23 04:35:47.0618+00") → UTC "Y-m-d H:i:s.u". */
    public function utcDateTime(string $value): string
    {
        $v = trim($value);
        // Postgres may print "+00" or "+05:30"; PHP needs "+00:00".
        if (preg_match('/([+-]\d{2})$/', $v)) {
            $v .= ':00';
        }
        $dt = new DateTimeImmutable($v, new DateTimeZone('UTC'));

        return $dt->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s.u');
    }

    private function bool(mixed $value): bool
    {
        if (is_bool($value)) {
            return $value;
        }

        return in_array(strtolower((string) $value), ['1', 't', 'true', 'y', 'yes', 'on'], true);
    }

    /** Supabase public storage URLs → the new site's storage URL (same bucket/path). */
    public function rewriteStorage(string $text, bool $json): string
    {
        $host = (string) parse_url($this->supabaseOrigin, PHP_URL_HOST);
        if ($this->storageBase === null || $host === '' || ! str_contains($text, $host)) {
            return $text;
        }
        $base = rtrim($this->storageBase, '/').'/';
        foreach (SupabaseImportPlan::STORAGE_PREFIXES as $prefix) {
            $from = rtrim($this->supabaseOrigin, '/').$prefix;
            $text = str_replace($from, $base, $text);
            if ($json) {
                // JSON may escape slashes ("https:\/\/...").
                $text = str_replace(str_replace('/', '\/', $from), str_replace('/', '\/', $base), $text);
            }
        }

        return $text;
    }
}
