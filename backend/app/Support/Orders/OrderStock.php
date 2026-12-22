<?php

namespace App\Support\Orders;

use App\Support\Rest\Hooks\WriteHooks;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Stock is counted as gone from the warehouse only when the courier picks the parcel up.
 *
 * An order takes its quantity off product_variants.stock when it is placed, so `stock` is what can still be sold and
 * nothing is oversold. That quantity stays "held" for the order (still on the shelf) until:
 *   - the order reaches Shipped / Partial Delivered / Delivered / Returned → stock_out_at (left the warehouse);
 *   - the order is cancelled, or deleted for good, before that → the quantity goes back to stock, stock_released_at.
 * A cancel after the parcel went out changes nothing here: the parcel comes back through receive-return, which
 * puts good items back once.
 */
final class OrderStock
{
    /** Statuses that mean the courier has the parcel (or had it). */
    public const OUT = ['shipped', 'partial_delivered', 'delivered', 'returned'];

    /** The order still holds stock that is physically in the warehouse. Unknown shape → false (never act on a guess). */
    public static function isHeld(array $o): bool
    {
        if (! array_key_exists('stock_out_at', $o) || ! array_key_exists('stock_released_at', $o)) {
            return false;
        }

        return ($o['status'] ?? null) !== 'abandoned' && empty($o['stock_out_at']) && empty($o['stock_released_at'])
            && ! in_array($o['status'] ?? null, self::OUT, true);
    }

    /** orders BEFORE UPDATE: mark out on pickup; give held stock back on a cancel before pickup. */
    public static function beforeUpdate(array $old, array &$changes): void
    {
        // Trash: a trashed order is no longer a sale, so what it held goes back at once (restoring it takes it again).
        if (array_key_exists('is_deleted', $changes) && (bool) $changes['is_deleted'] !== (bool) ($old['is_deleted'] ?? false)
            && array_key_exists('stock_out_at', $old) && array_key_exists('stock_released_at', $old)) {
            $now = now('UTC')->format('Y-m-d H:i:s.u');
            if ($changes['is_deleted']) {
                if (self::isHeld($old)) {
                    self::release((string) $old['id'], 'order_trashed');
                    $changes['stock_released_at'] = $now;
                }

                return;
            }
            if (! empty($old['stock_released_at']) && empty($old['stock_out_at']) && ! in_array($old['status'] ?? null, ['cancelled', 'abandoned', ...self::OUT], true)) {
                self::retake((string) $old['id'], 'order_restored');
                $changes['stock_released_at'] = null;
            }
        }
        if (! array_key_exists('status', $changes) || $changes['status'] === ($old['status'] ?? null) || ! self::isHeld($old)) {
            return;
        }
        $now = now('UTC')->format('Y-m-d H:i:s.u');
        if (in_array($changes['status'], self::OUT, true)) {
            $changes['stock_out_at'] = $now;
        } elseif ($changes['status'] === 'cancelled') {
            self::release((string) $old['id'], 'order_cancelled');
            $changes['stock_released_at'] = $now;
        }
    }

    /**
     * Change a variant's sellable stock by $delta and write the stock history row (one place, so nothing moves unlogged).
     * Caller holds the row lock. Never goes below zero.
     */
    public static function move(object $v, int $delta, string $reason, ?string $productId, ?string $size = null, ?string $note = null, ?string $actorId = null): void
    {
        $new = max(0, (int) $v->stock + $delta);
        DB::table('stock_adjustments')->insert(['id' => (string) Str::uuid(), 'variant_id' => $v->id, 'product_id' => $productId,
            'size' => ($size ?? '') !== '' ? $size : null, 'previous_stock' => (int) $v->stock, 'new_stock' => $new,
            'adjustment' => $new - (int) $v->stock, 'reason' => $reason, 'notes' => $note, 'adjusted_by' => $actorId,
            'created_at' => now('UTC')->format('Y-m-d H:i:s.u')]);
        DB::table('product_variants')->where('id', $v->id)->update(['stock' => $new]);
        WriteHooks::afterWrite('product_variants');
    }

    /**
     * Per variant, units that are neither on the shelf nor sold yet:
     *  in_transit       parcel with the courier (Shipped);
     *  awaiting_return  parcel coming back (Returned, or cancelled after pickup) and not yet received/inspected.
     *  A Partial Delivered order is left out: the courier data does not say which units came back.
     *
     * @return array<string, array{in_transit: int, awaiting_return: int}>
     */
    public static function flowByVariant(): array
    {
        $out = [];
        $items = DB::table('order_items as oi')->join('orders as o', 'o.id', '=', 'oi.order_id')
            ->where(fn ($q) => $q->where('o.status', 'shipped')
                ->orWhere(fn ($x) => $x->where('o.status', 'returned')->where(fn ($y) => $y->whereNull('o.return_status')->orWhere('o.return_status', '!=', 'inspected')))
                ->orWhere(fn ($x) => $x->where('o.status', 'cancelled')->whereNotNull('o.stock_out_at')->where(fn ($y) => $y->whereNull('o.return_status')->orWhere('o.return_status', '!=', 'inspected'))))
            ->get(['o.status', 'oi.product_id', 'oi.size', 'oi.color', 'oi.quantity']);
        foreach ($items as $item) {
            $v = self::variantFor($item);
            if ($v) {
                $k = $item->status === 'shipped' ? 'in_transit' : 'awaiting_return';
                $out[$v->id] ??= ['in_transit' => 0, 'awaiting_return' => 0];
                $out[$v->id][$k] += max(0, (int) $item->quantity);
            }
        }

        return $out;
    }

    /** Take an order's quantities off the sellable stock again (a trashed order restored). Refuses, changing nothing, when any item is short. */
    public static function retake(string $orderId, string $reason, ?string $actorId = null): void
    {
        $number = DB::table('orders')->where('id', $orderId)->value('order_number');
        $plan = [];
        foreach (DB::table('order_items')->where('order_id', $orderId)->get() as $item) {
            $v = self::variantFor($item, true);
            $qty = max(0, (int) $item->quantity);
            if ($v && $qty > 0) {
                $plan[] = [$v, $qty, $item];
            }
        }
        $need = [];
        foreach ($plan as [$v, $qty]) {
            $need[$v->id] = ($need[$v->id] ?? 0) + $qty;
        }
        foreach ($plan as [$v]) {
            if ((int) $v->stock < $need[$v->id]) {
                throw new \App\Support\Rest\RestError(400, 'P0001', "Not enough stock to restore this order (only {$v->stock} left)");
            }
        }
        foreach ($plan as [$v, $qty, $item]) {
            $fresh = DB::table('product_variants')->where('id', $v->id)->first();
            self::move($fresh, -$qty, $reason, $item->product_id, $item->size, $number ? "Order #$number" : null, $actorId);
        }
    }

    /** Put an order's held quantities back on its variants (caller checked isHeld, inside a transaction). Returns units. */
    public static function release(string $orderId, string $reason, ?string $actorId = null): int
    {
        $number = DB::table('orders')->where('id', $orderId)->value('order_number');
        $units = 0;
        foreach (DB::table('order_items')->where('order_id', $orderId)->get() as $item) {
            $v = self::variantFor($item, true);
            $qty = max(0, (int) $item->quantity);
            if (! $v || $qty === 0) {
                continue;
            }
            DB::table('stock_adjustments')->insert(['id' => (string) Str::uuid(), 'variant_id' => $v->id, 'product_id' => $item->product_id,
                'size' => $item->size !== '' ? $item->size : null, 'previous_stock' => (int) $v->stock, 'new_stock' => (int) $v->stock + $qty,
                'adjustment' => $qty, 'reason' => $reason, 'notes' => $number ? "Order #$number" : null, 'adjusted_by' => $actorId,
                'created_at' => now('UTC')->format('Y-m-d H:i:s.u')]);
            DB::table('product_variants')->where('id', $v->id)->increment('stock', $qty);
            $units += $qty;
        }
        if ($units > 0) {
            WriteHooks::afterWrite('product_variants'); // stock changed: bump the storefront revision
        }

        return $units;
    }

    /**
     * Stock row an order item draws from: the size/colour match, else the product's plain variant.
     * Same rule the order item editors use, so the quantity goes back where it was taken from.
     */
    public static function variantFor(object $item, bool $lock = false): ?object
    {
        $color = $item->color ?: null;
        $size = (string) ($item->size ?? '');

        return DB::table('product_variants as pv')->leftJoin('colors as c', 'c.id', '=', 'pv.color_id')->leftJoin('sizes as s', 's.id', '=', 'pv.size_id')
            ->where('pv.product_id', $item->product_id)
            ->where(fn ($q) => $q->whereNull('pv.color_id')->when($color !== null, fn ($q) => $q->orWhereRaw('lower(c.name) = lower(?)', [$color])))
            ->where(fn ($q) => $size === '' ? $q : $q->where('s.name', $size)->orWhereNull('pv.size_id'))
            ->when($color !== null, fn ($q) => $q->orderByRaw('lower(c.name) = lower(?) desc', [$color]))
            ->orderBy('pv.created_at')->when($lock, fn ($q) => $q->lockForUpdate())->first(['pv.id', 'pv.stock']);
    }

    /**
     * Units held per variant by orders that have not gone out yet (Trash included: a trashed order still holds
     * its stock until it is cancelled or deleted for good). @return array<string, int> variant id → units
     */
    public static function heldByVariant(): array
    {
        $out = [];
        $items = DB::table('order_items as oi')->join('orders as o', 'o.id', '=', 'oi.order_id')
            ->whereNotIn('o.status', ['abandoned', 'cancelled', ...self::OUT])
            ->whereNull('o.stock_out_at')->whereNull('o.stock_released_at')
            ->get(['oi.product_id', 'oi.size', 'oi.color', 'oi.quantity']);
        foreach ($items as $item) {
            $v = self::variantFor($item);
            if ($v) {
                $out[$v->id] = ($out[$v->id] ?? 0) + max(0, (int) $item->quantity);
            }
        }

        return $out;
    }

    /**
     * The same held units as heldByVariant(), split by what staff have done with the order: still Pending, or already
     * Confirmed (anything past Pending that has not gone out yet). @return array<string, array{pending: int, confirmed: int}>
     */
    public static function heldSplitByVariant(): array
    {
        $out = [];
        $items = DB::table('order_items as oi')->join('orders as o', 'o.id', '=', 'oi.order_id')
            ->whereNotIn('o.status', ['abandoned', 'cancelled', ...self::OUT])
            ->whereNull('o.stock_out_at')->whereNull('o.stock_released_at')
            ->get(['o.status', 'oi.product_id', 'oi.size', 'oi.color', 'oi.quantity']);
        foreach ($items as $item) {
            $v = self::variantFor($item);
            if ($v) {
                $out[$v->id] ??= ['pending' => 0, 'confirmed' => 0];
                $out[$v->id][$item->status === 'pending' ? 'pending' : 'confirmed'] += max(0, (int) $item->quantity);
            }
        }

        return $out;
    }

    /**
     * The orders behind one of the Inventory numbers, for one variant.
     * kind: 'held' (placed, not shipped yet), 'in_transit' (Shipped), 'returning' (coming back, not received yet).
     * @return list<array{order_id: string, order_number: ?string, status: string, customer_name: ?string, quantity: int}>
     */
    public static function ordersFor(string $variantId, string $kind): array
    {
        $variant = DB::table('product_variants')->where('id', $variantId)->first(['id', 'product_id']);
        if (! $variant) {
            return [];
        }
        $q = DB::table('order_items as oi')->join('orders as o', 'o.id', '=', 'oi.order_id')->where('oi.product_id', $variant->product_id);
        if ($kind === 'held') {
            $q->whereNotIn('o.status', ['abandoned', 'cancelled', ...self::OUT])->whereNull('o.stock_out_at')->whereNull('o.stock_released_at');
        } elseif ($kind === 'in_transit') {
            $q->where('o.status', 'shipped');
        } else {
            $notInspected = fn ($y) => $y->whereNull('o.return_status')->orWhere('o.return_status', '!=', 'inspected');
            $q->where(fn ($w) => $w->where(fn ($x) => $x->where('o.status', 'returned')->where($notInspected))
                ->orWhere(fn ($x) => $x->where('o.status', 'cancelled')->whereNotNull('o.stock_out_at')->where($notInspected)));
        }
        $out = [];
        foreach ($q->orderByDesc('o.created_at')->limit(300)->get(['o.id as order_id', 'o.order_number', 'o.status', 'o.customer_name', 'oi.product_id', 'oi.size', 'oi.color', 'oi.quantity']) as $r) {
            if (($v = self::variantFor($r)) && $v->id === $variantId) {
                $out[] = ['order_id' => $r->order_id, 'order_number' => $r->order_number, 'status' => $r->status, 'customer_name' => $r->customer_name, 'quantity' => max(0, (int) $r->quantity)];
            }
        }

        return $out;
    }

    /**
     * Why an order in Trash may not be deleted for good, or null when it may.
     * Kept for the books: anything the courier picked up (even if it later came back or was cancelled),
     * anything with money on it. A booked parcel must be cancelled first (with the courier too).
     */
    public static function purgeBlock(array $o, bool $wentOutBefore, bool $hasPayments): ?string
    {
        if (empty($o['is_deleted'])) {
            return 'not_in_trash';
        }
        if (! empty($o['stock_out_at']) || in_array($o['status'] ?? null, self::OUT, true) || $wentOutBefore) {
            return 'went_out';
        }
        if (in_array($o['booking_status'] ?? null, ['booking', 'uncertain'], true)) {
            return 'booking_unresolved';
        }
        if ((! empty($o['consignment_id']) || ($o['booking_status'] ?? null) === 'booked') && ($o['status'] ?? null) !== 'cancelled') {
            return 'cancel_first';
        }
        if (($o['advance_payment_status'] ?? null) === 'paid' || $hasPayments) {
            return 'has_payment';
        }

        return null;
    }

    /**
     * Partial delivery: Steadfast reports only the cash it collected, never which units stayed with the customer.
     * When the cash (plus any paid advance) is less than the price of even the cheapest unit, nothing was sold, the
     * money is only the delivery charge, so every unit is coming back. Anything else needs staff to say what came back.
     *
     * @param  iterable<object>  $items order_items rows (quantity, total)
     */
    public static function partialAllBack(object $order, iterable $items): bool
    {
        if ($order->cod_collected === null) {
            return false;
        }
        $paid = $order->advance_payment_status === 'paid' ? (float) ($order->advance_payment_amount ?? 0) : 0.0;
        $min = null;
        foreach ($items as $oi) {
            if ((int) $oi->quantity > 0) {
                $unit = (float) $oi->total / (int) $oi->quantity;
                $min = $min === null ? $unit : min($min, $unit);
            }
        }

        return $min !== null && (float) $order->cod_collected + $paid < $min;
    }
}
