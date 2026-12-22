<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Per-courier extra settings (Pathao username/password/store, eCourier user id, sandbox switch, ...).
// Staff-only like the rest of the couriers table.
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('couriers', 'config')) {
            Schema::table('couriers', function (Blueprint $table) {
                $table->json('config')->nullable();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('couriers', 'config')) {
            Schema::table('couriers', function (Blueprint $table) {
                $table->dropColumn('config');
            });
        }
    }
};
