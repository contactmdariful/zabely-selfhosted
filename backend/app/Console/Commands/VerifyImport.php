<?php

namespace App\Console\Commands;

use App\Support\Import\SupabaseImportPlan;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/**
 * Proves the copy is complete: same row count in every table and the same money/stock totals.
 * Exits non-zero on any difference, so it can gate the switch-over.
 */
class VerifyImport extends Command
{
    protected $signature = 'zabely:verify-import';

    protected $description = 'Compare row counts and totals between Supabase and MySQL';

    public function handle(): int
    {
        $source = DB::connection('supabase');
        $target = DB::connection();
        $problems = 0;

        $this->line(sprintf('  %-28s %10s %10s', 'table', 'supabase', 'mysql'));
        $pairs = [['users', 'auth.users where deleted_at is null', 'users']];
        foreach (SupabaseImportPlan::tables() as $t) {
            $pairs[] = [$t, "public.\"$t\"", $t];
        }
        foreach ($pairs as [$label, $from, $to]) {
            $a = (int) $source->selectOne("select count(*) as c from $from")->c;
            $b = (int) $target->table($to)->count();
            $ok = $a === $b;
            $problems += $ok ? 0 : 1;
            $this->line(sprintf('  %-28s %10d %10d %s', $label, $a, $b, $ok ? 'OK' : 'MISMATCH'));
        }

        foreach (SupabaseImportPlan::checksums() as $table => $columns) {
            foreach ($columns as $col) {
                $a = (string) ($source->selectOne("select coalesce(sum(\"$col\"), 0)::numeric(20,2) as s from public.\"$table\"")->s ?? '0');
                $b = (string) ($target->selectOne("select cast(coalesce(sum(`$col`), 0) as decimal(20,2)) as s from `$table`")->s ?? '0');
                $ok = bccomp($a, $b, 2) === 0;
                $problems += $ok ? 0 : 1;
                $this->line(sprintf('  sum(%s.%s) %s vs %s %s', $table, $col, $a, $b, $ok ? 'OK' : 'MISMATCH'));
            }
        }

        if ($problems) {
            $this->error("$problems difference(s) found — do not switch over.");

            return self::FAILURE;
        }
        $this->info('All tables and totals match.');

        return self::SUCCESS;
    }
}
