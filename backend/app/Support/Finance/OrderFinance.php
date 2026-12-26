<?php

namespace App\Support\Finance;

use App\Support\Marketing\AdSpend;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/**
 * One place for order money, used by the dashboard, Accounting and Reports alike.
 *
 * Earned only when delivered: revenue and profit count delivered / partly delivered orders by delivered_at.
 * Per order:
 *   sales           = total − customer shipping (products after discount)
 *   customer ship   = shipping_cost the customer paid (0 for free delivery)
 *   goods cost      = Σ item cost_price × qty     (snapshot at sale)
 *   extra cost      = Σ item extra_cost × qty     (packaging etc., snapshot at sale)
 *   courier charge  = actual (courier message / statement / staff) else the estimate for the zone
 *   COD charge      = actual else cod % of the cash collected
 *   profit          = sales + customer ship − goods − extra − courier − COD
 * Returned parcels: no sales, goods go back to stock; the courier charge (same as delivery) and extra cost are a loss.
 * Partly delivered: collected cash (when known) is the income; goods cost is counted in full.
 */
final class OrderFinance
{
    public const CONFIG_KEY = 'finance_config';

    public const DEFAULTS = ['cod_fee_percent' => 1.0, 'estimate_inside_dhaka' => 155.0, 'estimate_outside_dhaka' => 175.0];

    public static function config(): array
    {
        $raw = DB::table('site_settings')->where('key', self::CONFIG_KEY)->value('value');
        $v = is_string($raw) ? (json_decode($raw, true) ?: []) : [];
        $out = self::DEFAULTS;
        foreach (self::DEFAULTS as $k => $d) {
            if (isset($v[$k]) && is_numeric($v[$k]) && (float) $v[$k] >= 0) {
                $out[$k] = (float) $v[$k];
            }
        }

        return $out;
    }

    /** Money rows for orders matching $scope (a query callback on `orders as o`). */
    public static function rows(callable $scope): array
    {
        $cfg = self::config();
        $q = DB::table('orders as o')
            ->leftJoinSub(DB::table('order_items as oi')->leftJoin('return_inspections as ri', 'ri.order_item_id', '=', 'oi.id')
                // Units that came back good and went back on the shelf are not a goods cost (a partial delivery keeps only what stayed).
                ->selectRaw('oi.order_id, sum(coalesce(oi.cost_price,0) * greatest(0, oi.quantity - case when ri.restocked then coalesce(ri.good_qty,0) else 0 end)) goods,
                sum(coalesce(oi.extra_cost,0) * greatest(0, oi.quantity - case when ri.restocked then coalesce(ri.good_qty,0) else 0 end)) extra,
                sum(oi.cost_price is null) missing_cost')->groupBy('oi.order_id'), 'i', 'i.order_id', '=', 'o.id')
            ->where('o.is_deleted', false);
        $scope($q);
        $list = $q->get(['o.id', 'o.order_number', 'o.status', 'o.total', 'o.shipping_cost', 'o.shipping_zone', 'o.created_at', 'o.delivered_at',
            'o.courier_charge', 'o.cod_charge', 'o.cod_collected', 'o.courier_charge_source', 'o.consignment_id', 'o.advance_payment_amount',
            'o.advance_payment_status', 'o.updated_at', 'o.ad_id', 'o.campaign_id', 'i.goods', 'i.extra', 'i.missing_cost']);

        return $list->map(fn ($o) => self::compute((array) $o, $cfg))->all();
    }

    public static function compute(array $o, array $cfg): array
    {
        $r = fn ($v) => round((float) $v, 2);
        $status = $o['status'];
        $ship = (float) ($o['shipping_cost'] ?? 0);
        $total = (float) ($o['total'] ?? 0);
        $outside = ($o['shipping_zone'] ?? '') !== 'inside_dhaka';
        $courierKnown = $o['courier_charge'] !== null;
        $courier = $courierKnown ? (float) $o['courier_charge'] : ($outside ? $cfg['estimate_outside_dhaka'] : $cfg['estimate_inside_dhaka']);
        $advancePaid = ($o['advance_payment_status'] ?? null) === 'paid' ? (float) ($o['advance_payment_amount'] ?? 0) : 0.0;
        $goods = (float) ($o['goods'] ?? 0);
        $extra = (float) ($o['extra'] ?? 0);

        $delivered = $status === 'delivered';
        $partial = $status === 'partial_delivered';
        $returned = $status === 'returned';

        if ($delivered || $partial) {
            $income = $partial && $o['cod_collected'] !== null ? (float) $o['cod_collected'] + $advancePaid : $total;
            $customerShip = min($ship, $income);
            $sales = $income - $customerShip;
            $cash = $o['cod_collected'] !== null ? (float) $o['cod_collected'] : max(0.0, $income - $advancePaid);
            // Steadfast takes its fee on the cash left after the delivery charge.
            $cod = $o['cod_charge'] !== null ? (float) $o['cod_charge'] : round(max(0.0, $cash - $courier) * $cfg['cod_fee_percent'] / 100, 2);
            $profit = $sales + $customerShip - $goods - $extra - $courier - $cod;
            $kind = 'earned';
        } elseif ($returned) {
            [$sales, $customerShip, $goods, $cod] = [0.0, 0.0, 0.0, (float) ($o['cod_charge'] ?? 0)];
            $profit = -($courier + $extra + $cod);
            $kind = 'returned';
        } else {
            $sales = $total - $ship;
            $customerShip = $ship;
            $kind = in_array($status, ['confirmed', 'shipped'], true) ? 'pipeline' : 'other';
            // On the way: what it should earn once delivered (not counted in any total).
            $cash = max(0.0, $total - $advancePaid);
            $cod = $kind === 'pipeline' ? round(max(0.0, $cash - $courier) * $cfg['cod_fee_percent'] / 100, 2) : 0.0;
            $profit = $kind === 'pipeline' ? $sales + $customerShip - $goods - $extra - $courier - $cod : null;
        }

        return [
            'id' => $o['id'], 'order_number' => $o['order_number'], 'status' => $status, 'kind' => $kind,
            'created_at' => $o['created_at'], 'delivered_at' => $o['delivered_at'], 'updated_at' => $o['updated_at'] ?? null,
            'ad_id' => $o['ad_id'] ?? null, 'campaign_id' => $o['campaign_id'] ?? null, 'shipping_zone' => $o['shipping_zone'] ?? null,
            'sales' => $r($sales), 'customer_shipping' => $r($customerShip), 'goods_cost' => $r($goods), 'extra_cost' => $r($extra),
            'courier_charge' => $kind === 'other' ? null : $r($courier),
            'courier_charge_known' => $courierKnown, 'courier_charge_source' => $o['courier_charge_source'],
            'cod_charge' => $r($cod), 'delivery_gap' => $kind === 'earned' || $kind === 'pipeline' ? $r($courier - $customerShip) : null,
            'expected' => $kind === 'pipeline',
            'profit' => $profit === null ? null : $r($profit), 'missing_cost' => (int) ($o['missing_cost'] ?? 0) > 0,
            'total' => $r($total),
        ];
    }

    /** Totals for a Dhaka-day range [from, to] (YYYY-MM-DD). */
    public static function report(string $from, string $to, bool $withOrders = false): array
    {
        $start = \Carbon\CarbonImmutable::parse("$from 00:00:00", 'Asia/Dhaka')->utc()->format('Y-m-d H:i:s.u');
        $end = \Carbon\CarbonImmutable::parse("$to 23:59:59.999999", 'Asia/Dhaka')->utc()->format('Y-m-d H:i:s.u');

        // Delivery day; an order that somehow has no delivered_at (e.g. copied in by an import) falls back to its last update.
        $earned = self::rows(fn ($q) => $q->whereIn('o.status', ['delivered', 'partial_delivered'])
            ->whereRaw('coalesce(o.delivered_at, o.updated_at) between ? and ?', [$start, $end]));
        // Returns are counted on the day they were last updated (when the parcel came back).
        $returned = self::rows(fn ($q) => $q->where('o.status', 'returned')->whereBetween('o.updated_at', [$start, $end]));
        $pipeline = self::rows(fn ($q) => $q->whereIn('o.status', ['confirmed', 'shipped']));

        $sum = fn (array $rows, string $k) => round(array_sum(array_map(fn ($r) => (float) ($r[$k] ?? 0), $rows)), 2);
        $goodsSold = $sum($earned, 'goods_cost');
        $sales = $sum($earned, 'sales');
        $customerShip = $sum($earned, 'customer_shipping');
        $courier = $sum($earned, 'courier_charge');
        $orderProfit = $sum($earned, 'profit');
        $returnLoss = $sum($returned, 'profit');

        $income = (float) DB::table('incomes')->whereBetween('income_date', [$from, $to])->sum('amount');
        $expenses = DB::table('expenses as e')->leftJoin('expense_categories as c', 'c.id', '=', 'e.category_id')
            ->whereBetween('e.expense_date', [$from, $to])->groupBy('c.name_en')->selectRaw('coalesce(c.name_en, ?) category, sum(e.amount) amount', ['Uncategorized'])->get();
        $expenseTotal = round((float) $expenses->sum('amount'), 2);
        $ads = self::adSpendByDay($from, $to);
        $adSpend = round(array_sum($ads['days']), 2);

        $out = [
            'from' => $from, 'to' => $to,
            'delivered_orders' => count($earned),
            'sales' => $sales,
            'customer_shipping' => $customerShip,
            'revenue' => round($sales + $customerShip, 2),
            'goods_cost' => $goodsSold,
            'extra_cost' => $sum($earned, 'extra_cost'),
            'courier_charge' => $courier,
            'delivery_gap' => round($courier - $customerShip, 2),
            'cod_charge' => $sum($earned, 'cod_charge'),
            'order_profit' => $orderProfit,
            'returned_orders' => count($returned),
            'return_loss' => $returnLoss,
            'other_income' => round($income, 2),
            'expenses' => $expenseTotal,
            'expenses_by_category' => $expenses->map(fn ($e) => ['category' => $e->category, 'amount' => round((float) $e->amount, 2)])->values()->all(),
            'ad_spend' => $adSpend,
            'ad_spend_unconverted' => $ads['unconverted'],
            'net_profit' => round($orderProfit + $returnLoss + $income - $expenseTotal - $adSpend, 2),
            'estimated_courier_orders' => count(array_filter([...$earned, ...$returned], fn ($r) => ! $r['courier_charge_known'])),
            'missing_cost_orders' => count(array_filter($earned, fn ($r) => $r['missing_cost'])),
            'pipeline_orders' => count($pipeline),
            'pipeline_value' => $sum($pipeline, 'total'),
            'config' => self::config(),
        ];
        if ($withOrders) {
            $out['orders'] = array_values([...$earned, ...$returned]);
        }

        return $out;
    }

    /** Meta ad spend per Dhaka day in taka (account currency × the saved dollar rate). `unconverted` = spend we could not convert (no rate saved). */
    public static function adSpendByDay(string $from, string $to): array
    {
        $fx = AdSpend::get('fx_rate');
        $fx = is_numeric($fx) && (float) $fx >= 1 ? (float) $fx : null;
        $acct = strtoupper((string) AdSpend::get('currency'));
        $days = [];
        $unconverted = 0.0;
        $rows = DB::table('ad_spend_daily')->whereBetween('day', [$from, $to])->groupBy('day', 'currency')->selectRaw('day, currency, sum(spend) spend')->get();
        foreach ($rows as $r) {
            $cur = strtoupper((string) ($r->currency ?: $acct ?: 'BDT'));
            $rate = $cur === 'BDT' ? 1.0 : $fx;
            if ($rate === null) {
                $unconverted += (float) $r->spend;

                continue;
            }
            $d = substr((string) $r->day, 0, 10);
            $days[$d] = ($days[$d] ?? 0) + (float) $r->spend * $rate;
        }

        return ['days' => array_map(fn ($v) => round($v, 2), $days), 'unconverted' => round($unconverted, 2)];
    }

    private static function dhakaDay(?string $utc): ?string
    {
        return $utc ? CarbonImmutable::parse($utc, 'UTC')->setTimezone('Asia/Dhaka')->format('Y-m-d') : null;
    }

    /** First day of the bucket a Dhaka day belongs to. Weeks run Saturday to Friday. */
    public static function bucketStart(string $day, string $by): string
    {
        $d = CarbonImmutable::parse($day, 'Asia/Dhaka');
        if ($by === 'week') {
            return $d->subDays(($d->dayOfWeek + 1) % 7)->format('Y-m-d');
        }

        return $by === 'month' ? $d->startOfMonth()->format('Y-m-d') : $d->format('Y-m-d');
    }

    public static function bucketEnd(string $start, string $by): string
    {
        $d = CarbonImmutable::parse($start, 'Asia/Dhaka');

        return ($by === 'week' ? $d->addDays(6) : ($by === 'month' ? $d->endOfMonth() : $d))->format('Y-m-d');
    }

    /**
     * One row per day / week / month for [from, to] (widened to whole buckets). Same rules as report(), bucketed by the day each amount counts on:
     * delivered on the delivery day, returned on the return day, ads on the spend day, orders on the day they were placed.
     */
    public static function series(string $from, string $to, string $by = 'day'): array
    {
        $by = in_array($by, ['day', 'week', 'month'], true) ? $by : 'day';
        $max = ['day' => 92, 'week' => 371, 'month' => 731][$by];
        $today = now('Asia/Dhaka')->format('Y-m-d');
        $to = min($to, $today);
        if ($from > $to) {
            $from = $to;
        }
        $from = max($from, CarbonImmutable::parse($to, 'Asia/Dhaka')->subDays($max - 1)->format('Y-m-d'));
        $from = self::bucketStart($from, $by);
        $to = self::bucketEnd(self::bucketStart($to, $by), $by);
        $start = CarbonImmutable::parse("$from 00:00:00", 'Asia/Dhaka')->utc()->format('Y-m-d H:i:s.u');
        $end = CarbonImmutable::parse("$to 23:59:59.999999", 'Asia/Dhaka')->utc()->format('Y-m-d H:i:s.u');

        $blank = ['orders_placed' => 0, 'delivered' => 0, 'returned' => 0, 'sales' => 0.0, 'customer_shipping' => 0.0, 'revenue' => 0.0, 'goods_cost' => 0.0,
            'courier' => 0.0, 'cod' => 0.0, 'delivery_gap' => 0.0, 'order_profit' => 0.0, 'return_loss' => 0.0, 'ad_spend' => 0.0, 'other_income' => 0.0, 'expenses' => 0.0];
        $buckets = [];
        for ($d = CarbonImmutable::parse($from, 'Asia/Dhaka'); $d->format('Y-m-d') <= $to; $d = $by === 'day' ? $d->addDay() : ($by === 'week' ? $d->addWeek() : $d->addMonth())) {
            $k = $d->format('Y-m-d');
            $buckets[$k] = ['start' => $k, 'end' => self::bucketEnd($k, $by)] + $blank;
        }
        $put = function (?string $day, string $k, float|int $v) use (&$buckets, $by) {
            if ($day === null) {
                return;
            }
            $b = self::bucketStart($day, $by);
            if (isset($buckets[$b])) {
                $buckets[$b][$k] += $v;
            }
        };

        $earned = self::rows(fn ($q) => $q->whereIn('o.status', ['delivered', 'partial_delivered'])->whereRaw('coalesce(o.delivered_at, o.updated_at) between ? and ?', [$start, $end]));
        foreach ($earned as $r) {
            $day = self::dhakaDay($r['delivered_at'] ?? $r['updated_at']);
            $put($day, 'delivered', 1);
            $put($day, 'sales', $r['sales']);
            $put($day, 'customer_shipping', $r['customer_shipping']);
            $put($day, 'goods_cost', $r['goods_cost'] + $r['extra_cost']);
            $put($day, 'courier', (float) $r['courier_charge']);
            $put($day, 'cod', $r['cod_charge']);
            $put($day, 'delivery_gap', (float) $r['delivery_gap']);
            $put($day, 'order_profit', (float) $r['profit']);
        }
        $returned = self::rows(fn ($q) => $q->where('o.status', 'returned')->whereBetween('o.updated_at', [$start, $end]));
        foreach ($returned as $r) {
            $day = self::dhakaDay($r['updated_at']);
            $put($day, 'returned', 1);
            $put($day, 'return_loss', (float) $r['profit']);
        }
        $placed = DB::table('orders')->where('is_deleted', false)->whereBetween('created_at', [$start, $end])->pluck('created_at');
        foreach ($placed as $c) {
            $put(self::dhakaDay((string) $c), 'orders_placed', 1);
        }
        foreach (self::adSpendByDay($from, $to)['days'] as $day => $v) {
            $put($day, 'ad_spend', $v);
        }
        foreach (DB::table('incomes')->whereBetween('income_date', [$from, $to])->get(['income_date', 'amount']) as $i) {
            $put(substr((string) $i->income_date, 0, 10), 'other_income', (float) $i->amount);
        }
        foreach (DB::table('expenses')->whereBetween('expense_date', [$from, $to])->get(['expense_date', 'amount']) as $e) {
            $put(substr((string) $e->expense_date, 0, 10), 'expenses', (float) $e->amount);
        }

        $rows = [];
        $total = $blank;
        foreach ($buckets as $b) {
            $b['revenue'] = $b['sales'] + $b['customer_shipping'];
            $b['net_profit'] = $b['order_profit'] + $b['return_loss'] + $b['other_income'] - $b['expenses'] - $b['ad_spend'];
            foreach ($b as $k => $v) {
                if (is_float($v)) {
                    $b[$k] = round($v, 2);
                }
            }
            foreach ($blank as $k => $_) {
                $total[$k] += $b[$k];
            }
            $b['in_progress'] = $b['start'] <= $today && $b['end'] >= $today;
            $rows[] = $b;
        }
        $total['revenue'] = $total['sales'] + $total['customer_shipping'];
        $total['net_profit'] = $total['order_profit'] + $total['return_loss'] + $total['other_income'] - $total['expenses'] - $total['ad_spend'];
        foreach ($total as $k => $v) {
            if (is_float($v)) {
                $total[$k] = round($v, 2);
            }
        }

        return ['by' => $by, 'from' => $from, 'to' => $to, 'rows' => $rows, 'total' => $total, 'ad_spend_unconverted' => self::adSpendByDay($from, $to)['unconverted']];
    }
}
