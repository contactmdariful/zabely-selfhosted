<?php

namespace App\Console\Commands;

use App\Support\Courier\SteadfastPayments;
use Illuminate\Console\Command;

/** Hourly: new Steadfast payouts → real delivery charge, COD fee and cash on each order. */
class SyncCourierPayments extends Command
{
    protected $signature = 'zabely:sync-courier-payments {--full : Re-read every payout, not only new ones}';

    protected $description = 'Read Steadfast payouts and store the real courier charges on orders';

    public function handle(): int
    {
        $this->line(json_encode(SteadfastPayments::sync((bool) $this->option('full'))));

        return self::SUCCESS;
    }
}
