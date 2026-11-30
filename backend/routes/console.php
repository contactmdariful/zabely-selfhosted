<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// cPanel cron (installed by deploy/remote-deploy.sh): `* * * * * cd ~/zabely-app/current && php artisan schedule:run`
Schedule::command('zabely:process-order-sms')->everyMinute()->withoutOverlapping(5);
Schedule::command('zabely:sync-courier-status')->everyThirtyMinutes()->withoutOverlapping(10);
Schedule::command('zabely:low-stock-alert')->everyMinute()->withoutOverlapping(5);
Schedule::command('zabely:send-meta-events')->everyMinute()->withoutOverlapping(3);
