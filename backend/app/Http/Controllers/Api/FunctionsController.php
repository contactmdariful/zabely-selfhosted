<?php

namespace App\Http\Controllers\Api;

use App\Functions\AbandonedCheckout;
use App\Functions\BackfillStorageCache;
use App\Functions\CourierPayments;
use App\Functions\CourierStatement;
use App\Functions\CustomerAuth;
use App\Functions\GenerateProductFeed;
use App\Functions\GenerateSitemap;
use App\Functions\LowStockNotification;
use App\Functions\ManageTeam;
use App\Functions\Uddoktapay;
use App\Functions\CheckCourierHistory;
use App\Functions\CheckDuplicateOrder;
use App\Functions\Courier;
use App\Functions\CourierWebhook;
use App\Functions\EdgeFunction;
use App\Functions\FbPurchaseEvent;
use App\Functions\MetaCapiFunction;
use App\Functions\OrderStatusNotification;
use App\Functions\PlaceOrder;
use App\Functions\SendSms;
use App\Functions\SyncCourierStatus;
use App\Functions\TrackOrder;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * /functions/v1/{name}[/{subpath}] — supabase.functions.invoke(name) and the direct fetch() calls.
 * Each ported Edge Function is one class; names not ported yet answer 404 like Supabase does.
 */
class FunctionsController extends Controller
{
    /** @var array<string, class-string<EdgeFunction>> */
    public const FUNCTIONS = [
        'place-order' => PlaceOrder::class,
        'order-status-notification' => OrderStatusNotification::class,
        'send-sms' => SendSms::class,
        'abandoned-checkout' => AbandonedCheckout::class,
        'track-order' => TrackOrder::class,
        'check-duplicate-order' => CheckDuplicateOrder::class,
        'courier' => Courier::class,
        'courier-webhook' => CourierWebhook::class,
        'courier-statement' => CourierStatement::class,
        'courier-payments' => CourierPayments::class,
        'sync-courier-status' => SyncCourierStatus::class,
        'check-courier-history' => CheckCourierHistory::class,
        'meta-capi' => MetaCapiFunction::class,
        'fb-purchase-event' => FbPurchaseEvent::class,
        'customer-auth' => CustomerAuth::class,
        'manage-team' => ManageTeam::class,
        'uddoktapay' => Uddoktapay::class,
        'low-stock-notification' => LowStockNotification::class,
        'generate-sitemap' => GenerateSitemap::class,
        'generate-product-feed' => GenerateProductFeed::class,
        'backfill-storage-cache' => BackfillStorageCache::class,
    ];

    public function handle(Request $request, string $name, string $subpath = ''): Response
    {
        $class = self::FUNCTIONS[$name] ?? null;
        if ($class === null) {
            return response()->json(['code' => 'NOT_FOUND', 'message' => 'Requested function was not found'], 404, EdgeFunction::CORS);
        }
        $fn = app($class);
        if ($request->isMethod('OPTIONS')) {
            return response('ok', 200, $fn->cors());
        }

        return $fn->handle($request, $subpath);
    }
}
