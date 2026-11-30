<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// cPanel → Cron Jobs: `* * * * * cd ~/zabely/backend && php artisan schedule:run >> /dev/null 2>&1`
Schedule::command('zabely:process-order-sms')->everyMinute()->withoutOverlapping(5);
Schedule::command('zabely:sync-courier-status')->everyThirtyMinutes()->withoutOverlapping(10);
Schedule::command('zabely:low-stock-alert')->everyMinute()->withoutOverlapping(5);
