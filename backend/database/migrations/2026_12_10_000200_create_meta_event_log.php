<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Not a Supabase table: one line per event we sent to Meta's Conversions API (and Meta's answer),
// so a sudden drop in an event shows up in Admin → Meta events. Kept 30 days (routes/console.php).
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('meta_event_log', function (Blueprint $t) {
            $t->id();
            $t->string('event_name', 64);
            $t->string('event_id', 128)->nullable();
            $t->string('source', 20); // browser-relay (the page asked us to send it) or server (order / Purchase)
            $t->string('url', 512)->nullable();
            $t->string('status', 20); // sent, refused-<http>, failed-<http>
            $t->dateTime('created_at', 6)->index();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('meta_event_log');
    }
};
