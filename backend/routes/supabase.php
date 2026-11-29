<?php

use App\Http\Controllers\Api\GoTrueController;
use App\Http\Controllers\Api\RestController;
use App\Http\Controllers\Api\RpcController;
use Illuminate\Support\Facades\Route;

/*
| Supabase-compatible HTTP API (see docs/SUPABASE-COMPAT-API.md). No /api prefix: supabase-js calls
| {SUPABASE_URL}/auth/v1/..., /rest/v1/..., /functions/v1/..., /storage/v1/...
*/

Route::prefix('auth/v1')->group(function () {
    Route::post('token', [GoTrueController::class, 'token']);
    Route::get('user', [GoTrueController::class, 'user']);
    Route::put('user', [GoTrueController::class, 'updateUser']);
    Route::post('logout', [GoTrueController::class, 'logout']);
});

Route::prefix('rest/v1')->group(function () {
    Route::match(['GET', 'POST'], 'rpc/{fn}', [RpcController::class, 'handle'])->where('fn', '[a-z_][a-z0-9_]*');
    Route::match(['GET', 'HEAD', 'POST', 'PATCH', 'DELETE'], '{table}', [RestController::class, 'handle'])
        ->where('table', '[a-z_][a-z0-9_]*');
});
