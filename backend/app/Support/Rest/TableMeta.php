<?php

namespace App\Support\Rest;

use Illuminate\Support\Facades\Schema;

/** Column types, primary keys and foreign keys of the MySQL schema, cached per process. */
final class TableMeta
{
    private static array $columns = [];

    private static array $pk = [];

    private static array $fks = [];

    private static ?array $allFks = null;

    /** @return array<string, array{type:string, type_name:string, nullable:bool, generated:bool, default:mixed}> in table order */
    public static function columns(string $table): array
    {
        if (! isset(self::$columns[$table])) {
            $cols = [];
            foreach (Schema::getColumns($table) as $c) {
                $cols[$c['name']] = ['type' => strtolower($c['type']), 'type_name' => strtolower($c['type_name']),
                    'nullable' => (bool) $c['nullable'], 'generated' => ! empty($c['generation']), 'default' => $c['default']];
            }
            self::$columns[$table] = $cols;
        }

        return self::$columns[$table];
    }

    public static function has(string $table, string $column): bool
    {
        return isset(self::columns($table)[$column]);
    }

    /** @return list<string> */
    public static function primaryKey(string $table): array
    {
        if (! isset(self::$pk[$table])) {
            self::$pk[$table] = ['id'];
            foreach (Schema::getIndexes($table) as $i) {
                if ($i['primary']) {
                    self::$pk[$table] = $i['columns'];
                }
            }
        }

        return self::$pk[$table];
    }

    /** Foreign keys declared on $table: list of [column, foreign_table, foreign_column, name]. */
    public static function foreignKeys(string $table): array
    {
        if (! isset(self::$fks[$table])) {
            self::$fks[$table] = array_map(fn ($f) => [
                'column' => $f['columns'][0], 'table' => $f['foreign_table'], 'foreign' => $f['foreign_columns'][0], 'name' => $f['name'],
            ], array_filter(Schema::getForeignKeys($table), fn ($f) => count($f['columns']) === 1));
        }

        return self::$fks[$table];
    }

    /** Plain literal column defaults (not expressions like CURRENT_TIMESTAMP), as PHP values. */
    public static function literalDefaults(string $table): array
    {
        $out = [];
        foreach (self::columns($table) as $name => $m) {
            $d = $m['default'];
            if ($d === null || $m['generated'] || str_contains((string) $d, '(') || stripos((string) $d, 'current_timestamp') !== false) {
                continue;
            }
            $d = trim((string) $d);
            if (strlen($d) >= 2 && $d[0] === "'" && $d[strlen($d) - 1] === "'") {
                $d = str_replace("''", "'", substr($d, 1, -1));
            }
            $out[$name] = $d;
        }

        return $out;
    }

    public static function isBoolean(string $table, string $column): bool
    {
        return (self::columns($table)[$column]['type'] ?? '') === 'tinyint(1)';
    }

    public static function flush(): void
    {
        self::$columns = self::$pk = self::$fks = [];
        self::$allFks = null;
    }
}
