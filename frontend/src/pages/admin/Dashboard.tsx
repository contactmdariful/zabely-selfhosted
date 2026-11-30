import { Suspense, useState, useEffect } from 'react';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import { subscribeQueryPolling } from '@/lib/sharedQueryPolling';
import { dashboardSummaryQuery } from '@/lib/dashboardSummaryQuery';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { adminSecondaryGate } from '@/lib/requestGate';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  ShoppingCart,
  Package,
  Users,
  TrendingUp,
  AlertTriangle,
  CheckCircle,
  Truck,
  Clock,
  PackageX,
  BarChart3,
  CreditCard,
  Wallet,
  PhoneCall,
  Plus,
  FileText,
  DollarSign,
  Target,
  ArrowRight,
  Sun,
  Moon,
  Sunset,
  RefreshCw,
} from 'lucide-react';
import AdminLayout from '@/components/admin/AdminLayout';
import KpiCard from '@/components/admin/dashboard/KpiCard';
import { BestSellers, OrderFunnel, OrderSources } from '@/components/admin/dashboard/DashboardPanels';
import { useBestSellers, useDashboardAnalytics } from '@/hooks/useDashboardAnalytics';
import { useAdminProfile } from '@/hooks/useAdminProfile';
import StatCard from '@/components/admin/StatCard';
import LazyMount from '@/components/common/LazyMount';
import { Link } from 'react-router-dom';
import { format, startOfDay } from '@/lib/bdDate';
import { SALE_STATUSES } from '@/lib/salesLogic';



const LOW_STOCK_THRESHOLD = 5;

const DashboardCharts = lazyWithRetry(() => import('@/components/admin/DashboardCharts'));
const OverviewCharts = lazyWithRetry(() => import('@/components/admin/dashboard/OverviewCharts'));

const PERIOD_LABELS = { '7d': '7 days', '30d': '30 days', '90d': '90 days' } as const;

const STATUS_BADGE_CLASSES: Record<string, string> = {
  pending: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400',
  confirmed: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
  shipped: 'bg-violet-100 text-violet-800 dark:bg-violet-900/30 dark:text-violet-400',
  delivered: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400',
  cancelled: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
  returned: 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400',
  partial_delivered: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400',
  abandoned: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/30 dark:text-cyan-400',
};

const STATUS_LABELS: Record<string, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  returned: 'Returned',
  partial_delivered: 'Partial Delivered',
  abandoned: 'Incomplete',
};

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return { text: 'Good Morning', icon: Sun };
  if (hour < 17) return { text: 'Good Afternoon', icon: Sunset };
  return { text: 'Good Evening', icon: Moon };
};

const getBanglaDate = () => {
  return format(new Date(), 'dd MMMM yyyy, EEEE');
};

const Dashboard = () => {
  const [timeRange, setTimeRange] = useState<'7d' | '30d' | '90d'>('30d');
  const greeting = getGreeting();
  const profile = useAdminProfile();
  const GreetingIcon = greeting.icon;
  const queryClient = useQueryClient();

  // Light polling instead of Realtime postgres_changes (Realtime overloads the small DB).
  useEffect(() => {
    const stops = ['admin-recent-orders']
      .map(key => subscribeQueryPolling(queryClient, key));
    return () => stops.forEach(stop => stop());
  }, [queryClient]);

  // Single aggregated summary: order KPIs + product + customer counts.
  // Replaces the previous three queries that each downloaded/counted rows
  // client-side. Same numbers, one round-trip, computed server-side.
  const { data: summary, isLoading: summaryLoading, isFetching: summaryRefreshing, refetch: refreshSummary } = useQuery({
    ...dashboardSummaryQuery(),
    placeholderData: (prev) => prev,
  });

  const ordersLoading = summaryLoading;
  const orderStats = summary
    ? {
        total: Number(summary.total || 0),
        todayOrders: Number(summary.todayOrders || 0),
        todaySales: Number(summary.todaySales || 0),
        todayDeliveredRevenue: Number(summary.todayDeliveredRevenue || 0),
        pending: Number(summary.pending || 0),
        pendingValue: Number(summary.pendingValue || 0),
        confirmed: Number(summary.confirmed || 0),
        shipped: Number(summary.shipped || 0),
        delivered: Number(summary.delivered || 0),
        abandoned: Number(summary.abandoned || 0),
        flagged: Number(summary.flagged || 0),
        totalRevenue: Number(summary.totalRevenue || 0),
        aov: Number(summary.aov || 0),
        conversionRate: Number(summary.conversionRate || 0),
      }
    : undefined;



  // Secondary widgets wait for the primary KPI round-trip to come back.
  // Measured: 9 queries fired simultaneously on mount, so the KPI RPC that
  // fills Orders / Revenue / AOV / Conversion competed with 8 secondary
  // requests for the same connection + database. Primary first, rest after.
  const primaryReady = !!summary;

  // Period analytics for the top of the page (KPI cards, charts, funnel, sources, best sellers).
  const { data: analytics, isPending: analyticsLoading } = useDashboardAnalytics(timeRange);
  const { data: bestSellers, isPending: bestSellersLoading } = useBestSellers(timeRange, analytics?.placedOrderIds);
  const periodLabel = PERIOD_LABELS[timeRange];
  const taka = (n: number) => `৳${Math.round(n).toLocaleString()}`;

  // Today's profit query
  const { data: todayProfit, isPending: todayProfitLoading } = useQuery({
    enabled: primaryReady,
    queryKey: ['admin-today-profit'],
    queryFn: () => adminSecondaryGate(async () => {
      const today = startOfDay(new Date());

      // Single round-trip: order totals + their item costs come back together.
      // Previously this was two sequential requests (orders, then order_items),
      // which cost two full network round-trips before the card could render.
      const { data: todaySaleOrders, error: ordersError } = await supabase
        .from('orders')
        .select('id, total, order_items(cost_price, quantity)')
        .eq('is_deleted', false)
        .in('status', SALE_STATUSES)
        .gte('created_at', today.toISOString());

      if (ordersError) throw ordersError;

      if (!todaySaleOrders || todaySaleOrders.length === 0) {
        return { revenue: 0, cost: 0, profit: 0 };
      }

      const revenue = todaySaleOrders.reduce((sum, o) => sum + Number(o.total), 0);
      const cost = todaySaleOrders.reduce(
        (sum, o) =>
          sum +
          (o.order_items || []).reduce(
            (itemSum: number, item: { cost_price: number | null; quantity: number }) =>
              itemSum + Number(item.cost_price || 0) * item.quantity,
            0,
          ),
        0,
      );

      return { revenue, cost, profit: revenue - cost };
    }),
  });

  // Recent orders
  const { data: recentOrders, isPending: recentOrdersLoading } = useQuery({
    queryKey: ['admin-recent-orders'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('orders')
        .select('id, order_number, customer_name, total, status, created_at')
        .eq('is_deleted', false)
        .order('created_at', { ascending: false })
        .limit(10);

      if (error) throw error;
      return data;
    },
  });

  // Product counts come from the aggregated summary (no extra requests).
  const productsLoading = summaryLoading;
  const productStats = summary
    ? {
        total: Number(summary.products || 0),
        featured: Number(summary.featuredProducts || 0),
      }
    : undefined;

  const { data: lowStockItems, isPending: lowStockLoading } = useQuery({
    enabled: primaryReady,
    queryKey: ['admin-low-stock'],
    queryFn: () => adminSecondaryGate(async () => {
      const { data, error } = await supabase
        .from('product_variants')
        .select(`
          id,
          stock,
          product_id,
          size:sizes(name),
          color:colors(name),
          products!inner (
            id,
            name_en,
            slug,
            is_active
          )
        `)
        .eq('products.is_active', true)
        .lte('stock', LOW_STOCK_THRESHOLD)
        .order('stock', { ascending: true })
        .limit(10);

      if (error) throw error;
      return data;
    }),
  });

  // Customer counts come from the aggregated summary (no extra requests).
  const customersLoading = summaryLoading;
  const customerStats = summary
    ? {
        total: Number(summary.customersTotal || 0),
        blocked: Number(summary.customersBlocked || 0),
      }
    : undefined;

  // Order limit blocked stats
  const { data: orderLimitStats, isPending: orderLimitLoading } = useQuery({
    enabled: primaryReady,
    queryKey: ['admin-order-limit-stats'],
    queryFn: () => adminSecondaryGate(async () => {
      const today = startOfDay(new Date());
      // Sequential inside one gate slot: three tiny counts, no connection burst.
      const totalResult = await supabase.from('order_limit_notifications').select('id', { count: 'exact', head: true });
      const pendingResult = await supabase.from('order_limit_notifications').select('id', { count: 'exact', head: true }).eq('is_sent', false);
      const todayResult = await supabase.from('order_limit_notifications').select('id', { count: 'exact', head: true }).gte('notified_at', today.toISOString());

      return {
        total: totalResult.count || 0,
        pendingNotify: pendingResult.count || 0,
        today: todayResult.count || 0,
      };
    }),
  });

  // Advance payment statistics
  const { data: advancePaymentStats, isPending: advancePaymentLoading } = useQuery({
    enabled: primaryReady,
    queryKey: ['admin-advance-payment-stats'],
    queryFn: () => adminSecondaryGate(async () => {
      const { data: orders, error } = await supabase
        .from('orders')
        .select('advance_payment_status, advance_payment_amount')
        .eq('is_deleted', false)
        .neq('advance_payment_status', 'not_required');

      if (error) throw error;

      const pending = orders?.filter((o) => o.advance_payment_status === 'pending') || [];
      const paid = orders?.filter((o) => o.advance_payment_status === 'paid') || [];
      const failed = orders?.filter((o) => o.advance_payment_status === 'failed') || [];

      const pendingAmount = pending.reduce((sum, o) => sum + Number(o.advance_payment_amount || 0), 0);
      const paidAmount = paid.reduce((sum, o) => sum + Number(o.advance_payment_amount || 0), 0);

      return {
        pending: pending.length,
        paid: paid.length,
        failed: failed.length,
        total: orders?.length || 0,
        pendingAmount,
        paidAmount,
      };
    }),
  });

  // Recent pending advance payment orders
  const { data: pendingAdvanceOrders, isPending: pendingAdvanceLoading } = useQuery({
    enabled: primaryReady,
    queryKey: ['admin-pending-advance-orders'],
    queryFn: () => adminSecondaryGate(async () => {
      const { data, error } = await supabase
        .from('orders')
        .select('id, order_number, customer_name, customer_phone, advance_payment_amount, created_at, status')
        .eq('is_deleted', false)
        .eq('advance_payment_status', 'pending')
        .order('created_at', { ascending: false })
        .limit(5);

      if (error) throw error;
      return data;
    }),
  });

  // Recent failed advance payment orders
  const { data: failedAdvanceOrders, isPending: failedAdvanceLoading } = useQuery({
    enabled: primaryReady,
    queryKey: ['admin-failed-advance-orders'],
    queryFn: () => adminSecondaryGate(async () => {
      const { data, error } = await supabase
        .from('orders')
        .select('id, order_number, customer_name, customer_phone, advance_payment_amount, created_at, status')
        .eq('is_deleted', false)
        .eq('advance_payment_status', 'failed')
        .order('created_at', { ascending: false })
        .limit(5);

      if (error) throw error;
      return data;
    }),
  });

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Welcome Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <GreetingIcon className="h-6 w-6 text-amber-500" />
              <h1 className="text-2xl font-bold tracking-tight">{greeting.text}, {profile.name}</h1>
            </div>
            <p className="text-sm text-muted-foreground">{getBanglaDate()}</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Button size="sm" variant="outline" className="gap-1.5" disabled={summaryRefreshing}
              onClick={() => void refreshSummary({ cancelRefetch: false })}>
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>
            <Link to="/admin/orders">
              <Button size="sm" variant="outline" className="gap-1.5">
                <Plus className="h-3.5 w-3.5" />
                New Order
              </Button>
            </Link>
            <Link to="/admin/products/new">
              <Button size="sm" variant="outline" className="gap-1.5">
                <Package className="h-3.5 w-3.5" />
                Add Product
              </Button>
            </Link>
            <Link to="/admin/reports">
              <Button size="sm" variant="outline" className="gap-1.5">
                <FileText className="h-3.5 w-3.5" />
                Reports
              </Button>
            </Link>
            <Select value={timeRange} onValueChange={(v) => setTimeRange(v as typeof timeRange)}>
              <SelectTrigger className="w-36 h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7d">Last 7 days</SelectItem>
                <SelectItem value="30d">Last 30 days</SelectItem>
                <SelectItem value="90d">Last 90 days</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Period overview: KPIs, revenue, orders, funnel, sources, best sellers */}
        <div className="grid gap-3 sm:gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard title="Revenue" icon={Wallet} kpi={analytics?.revenue} format={taka} loading={analyticsLoading} periodLabel={periodLabel} />
          <KpiCard title="Orders" icon={ShoppingCart} kpi={analytics?.orders} format={(n) => n.toLocaleString()} loading={analyticsLoading} periodLabel={periodLabel} />
          <KpiCard title="New Customers" icon={Users} kpi={analytics?.customers} format={(n) => n.toLocaleString()} loading={analyticsLoading} periodLabel={periodLabel} />
          <KpiCard title="Avg. Order Value" icon={BarChart3} kpi={analytics?.aov} format={taka} loading={analyticsLoading} periodLabel={periodLabel} />
        </div>

        <Suspense fallback={<div className="grid gap-4 lg:grid-cols-3"><Skeleton className="h-[360px] lg:col-span-2" /><Skeleton className="h-[360px]" /></div>}>
          <OverviewCharts data={analytics} loading={analyticsLoading} periodLabel={periodLabel} />
        </Suspense>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <OrderFunnel data={analytics} loading={analyticsLoading} periodLabel={periodLabel} />
          <OrderSources data={analytics} loading={analyticsLoading} periodLabel={periodLabel} />
          <div className="md:col-span-2 xl:col-span-1">
            <BestSellers rows={bestSellers} loading={bestSellersLoading} periodLabel={periodLabel} />
          </div>
        </div>

        {/* Recent Orders Table */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-lg font-semibold flex items-center gap-2">
              <ShoppingCart className="h-5 w-5" />
              Recent Orders
            </h3>
            <Link to="/admin/orders">
              <Button size="sm" variant="outline" className="gap-1.5">
                View All Orders
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
          <Card>
            <CardContent className="p-0">
              {recentOrdersLoading ? (
                <div className="p-6"><Skeleton className="h-48 w-full" /></div>
              ) : recentOrders && recentOrders.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Order #</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right hidden sm:table-cell">Time</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recentOrders.map((order) => (
                      <TableRow key={order.id}>
                        <TableCell>
                          <Link to={`/admin/orders?q=${encodeURIComponent(order.order_number)}`} className="font-mono text-sm font-medium hover:underline text-primary">
                            {order.order_number}
                          </Link>
                        </TableCell>
                        <TableCell className="text-sm">{order.customer_name}</TableCell>
                        <TableCell className="text-right font-medium">৳{Number(order.total).toLocaleString()}</TableCell>
                        <TableCell>
                          <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_BADGE_CLASSES[order.status] || ''}`}>
                            {STATUS_LABELS[order.status] || order.status}
                          </span>
                        </TableCell>
                        <TableCell className="text-right text-xs text-muted-foreground hidden sm:table-cell">
                          {format(new Date(order.created_at), 'MMM dd, HH:mm')}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <div className="p-6 text-center text-muted-foreground">No orders yet</div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="flex items-center gap-3 pt-2">
          <h2 className="text-lg font-semibold">Today &amp; Operations</h2>
          <Separator className="flex-1" />
        </div>

        {/* Highlighted Quick Stats */}
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-3">
          <Link to="/admin/orders?status=pending" className="block">
            <Card className="border-2 border-amber-400 bg-gradient-to-br from-amber-50 to-amber-100/50 dark:from-amber-950/40 dark:to-amber-900/20 hover:shadow-lg transition-all cursor-pointer group">
              <CardContent className="pt-4 sm:pt-6 pb-4">
                {ordersLoading ? (
                  <Skeleton className="h-20 w-full" />
                ) : (
                  <div className="flex items-center gap-3 sm:gap-4">
                    <div className="flex-1 min-w-0 space-y-0.5 sm:space-y-1">
                      <p className="text-xs sm:text-sm font-medium text-amber-700 dark:text-amber-400">Pending Orders</p>
                      <p className="text-2xl sm:text-4xl font-bold text-amber-800 dark:text-amber-300">{orderStats?.pending || 0}</p>
                      <p className="text-[10px] sm:text-xs text-amber-600 dark:text-amber-500 truncate">Orders waiting for confirmation</p>
                    </div>
                    <div className="shrink-0 p-2.5 sm:p-4 rounded-full bg-amber-200/50 dark:bg-amber-800/30 group-hover:scale-110 transition-transform">
                      <Clock className="h-6 w-6 sm:h-10 sm:w-10 text-amber-600 dark:text-amber-400" />
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </Link>

          <Card className="border-2 border-emerald-400 bg-gradient-to-br from-emerald-50 to-emerald-100/50 dark:from-emerald-950/40 dark:to-emerald-900/20">
            <CardContent className="pt-4 sm:pt-6 pb-4">
              {ordersLoading ? (
                <Skeleton className="h-20 w-full" />
              ) : (
                <div className="flex items-center gap-3 sm:gap-4">
                  <div className="flex-1 min-w-0 space-y-0.5 sm:space-y-1">
                    <p className="text-xs sm:text-sm font-medium text-emerald-700 dark:text-emerald-400">Today's Sales</p>
                    <p className="text-2xl sm:text-4xl font-bold text-emerald-800 dark:text-emerald-300">৳{(orderStats?.todaySales || 0).toLocaleString()}</p>
                    <p className="text-[10px] sm:text-xs text-emerald-600 dark:text-emerald-500">{orderStats?.todayOrders || 0} orders today</p>
                  </div>
                  <div className="shrink-0 p-2.5 sm:p-4 rounded-full bg-emerald-200/50 dark:bg-emerald-800/30">
                    <Wallet className="h-6 w-6 sm:h-10 sm:w-10 text-emerald-600 dark:text-emerald-400" />
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-2 border-violet-400 bg-gradient-to-br from-violet-50 to-violet-100/50 dark:from-violet-950/40 dark:to-violet-900/20">
            <CardContent className="pt-4 sm:pt-6 pb-4">
              {todayProfitLoading ? (
                <Skeleton className="h-20 w-full" />
              ) : (
                <div className="flex items-center gap-3 sm:gap-4">
                  <div className="flex-1 min-w-0 space-y-0.5 sm:space-y-1">
                    <p className="text-xs sm:text-sm font-medium text-violet-700 dark:text-violet-400">Today's Profit</p>
                    <p className="text-2xl sm:text-4xl font-bold text-violet-800 dark:text-violet-300">৳{(todayProfit?.profit || 0).toLocaleString()}</p>
                    <p className="text-[10px] sm:text-xs text-violet-600 dark:text-violet-500">Revenue ৳{(todayProfit?.revenue || 0).toLocaleString()} - Cost ৳{(todayProfit?.cost || 0).toLocaleString()}</p>
                  </div>
                  <div className="shrink-0 p-2.5 sm:p-4 rounded-full bg-violet-200/50 dark:bg-violet-800/30">
                    <DollarSign className="h-6 w-6 sm:h-10 sm:w-10 text-violet-600 dark:text-violet-400" />
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Main Stats with Trends */}
        <div className="grid gap-3 sm:gap-4 grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Total Orders"
            value={orderStats?.total || 0}
            icon={ShoppingCart}
            description={`${orderStats?.todayOrders || 0} orders today`}
            isLoading={ordersLoading}
            trend={analytics?.orders.change != null ? { value: analytics.orders.change, label: `vs prev ${periodLabel}` } : undefined}
          />
          <StatCard
            title="Total Revenue"
            value={`৳${orderStats?.totalRevenue?.toLocaleString() || 0}`}
            icon={TrendingUp}
            description="From delivered orders"
            isLoading={ordersLoading}
            trend={analytics?.revenue.change != null ? { value: analytics.revenue.change, label: `vs prev ${periodLabel}` } : undefined}
          />
          <StatCard
            title="Avg Order Value"
            value={`৳${orderStats?.aov?.toLocaleString() || 0}`}
            icon={BarChart3}
            description="Per order average"
            isLoading={ordersLoading}
          />
          <StatCard
            title="Conversion Rate"
            value={`${orderStats?.conversionRate || 0}%`}
            icon={Target}
            description="Delivered / Total"
            isLoading={ordersLoading}
            variant={
              (orderStats?.conversionRate || 0) >= 50 ? 'success' :
              (orderStats?.conversionRate || 0) >= 25 ? 'warning' : 'danger'
            }
          />
        </div>

        <div className="grid gap-3 sm:gap-4 grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Total Products"
            value={productStats?.total || 0}
            icon={Package}
            description={`${productStats?.featured || 0} featured`}
            isLoading={productsLoading}
          />
          <StatCard
            title="Total Customers"
            value={customerStats?.total || 0}
            icon={Users}
            description={`${customerStats?.blocked || 0} blocked`}
            isLoading={customersLoading}
          />
          <Link to="/admin/orders" className="block col-span-2 sm:col-span-1">
            <StatCard
              title="Incomplete"
              value={orderStats?.abandoned || 0}
              icon={PhoneCall}
              description="Potential recovery"
              isLoading={ordersLoading}
              variant="warning"
            />
          </Link>
          <StatCard
            title="Flagged Orders"
            value={orderStats?.flagged || 0}
            icon={AlertTriangle}
            description="Requires attention"
            isLoading={ordersLoading}
            variant={(orderStats?.flagged || 0) > 0 ? 'danger' : 'default'}
          />
        </div>

        {/* Order Limit Stats */}
        <div className="grid gap-3 sm:gap-4 grid-cols-2 lg:grid-cols-3">
          <StatCard
            title="Order Limit Blocked"
            value={orderLimitStats?.total || 0}
            icon={PackageX}
            description={`${orderLimitStats?.today || 0} today`}
            isLoading={orderLimitLoading}
            variant={(orderLimitStats?.total || 0) > 0 ? 'warning' : 'default'}
          />
          <StatCard
            title="Pending Notifications"
            value={orderLimitStats?.pendingNotify || 0}
            icon={Clock}
            description="SMS not yet sent"
            isLoading={orderLimitLoading}
            variant={(orderLimitStats?.pendingNotify || 0) > 0 ? 'warning' : 'default'}
          />
          <StatCard
            title="Notified Customers"
            value={(orderLimitStats?.total || 0) - (orderLimitStats?.pendingNotify || 0)}
            icon={CheckCircle}
            description="Cooldown SMS sent"
            isLoading={orderLimitLoading}
            variant="success"
          />
        </div>

        {/* Advance Payment Stats */}
        <Card className="border-l-4 border-l-orange-500">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <CreditCard className="h-5 w-5 text-orange-500" />
                Advance Payment Overview
              </CardTitle>
              {(advancePaymentStats?.pending || 0) > 0 && (
                <Link to="/admin/orders?advance_payment=pending">
                  <Button size="sm" variant="outline" className="text-orange-600 border-orange-300 hover:bg-orange-50">
                    View Pending ({advancePaymentStats?.pending})
                  </Button>
                </Link>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {advancePaymentLoading ? (
              <Skeleton className="h-16 w-full" />
            ) : (advancePaymentStats?.total || 0) > 0 ? (
              <div className="grid grid-cols-2 gap-2 sm:gap-4 sm:grid-cols-4">
                <div className="text-center p-3 rounded-lg bg-orange-50 dark:bg-orange-950/20">
                  <div className="text-2xl font-bold text-orange-600">{advancePaymentStats?.pending || 0}</div>
                  <div className="text-xs text-muted-foreground">Pending</div>
                  <div className="text-xs text-orange-600 font-medium mt-1">৳{advancePaymentStats?.pendingAmount?.toLocaleString() || 0}</div>
                </div>
                <div className="text-center p-3 rounded-lg bg-green-50 dark:bg-green-950/20">
                  <div className="text-2xl font-bold text-green-600">{advancePaymentStats?.paid || 0}</div>
                  <div className="text-xs text-muted-foreground">Paid</div>
                  <div className="text-xs text-green-600 font-medium mt-1">৳{advancePaymentStats?.paidAmount?.toLocaleString() || 0}</div>
                </div>
                <div className="text-center p-3 rounded-lg bg-red-50 dark:bg-red-950/20">
                  <div className="text-2xl font-bold text-red-600">{advancePaymentStats?.failed || 0}</div>
                  <div className="text-xs text-muted-foreground">Failed</div>
                </div>
                <div className="text-center p-3 rounded-lg bg-muted">
                  <div className="text-2xl font-bold">{advancePaymentStats?.total || 0}</div>
                  <div className="text-xs text-muted-foreground">Total Required</div>
                </div>
              </div>
            ) : (
              <div className="text-center py-4 text-muted-foreground text-sm">
                No advance payments required yet
              </div>
            )}
          </CardContent>
        </Card>

        {/* Pending & Failed Advance Payment Orders */}
        {((pendingAdvanceOrders?.length || 0) > 0 || (failedAdvanceOrders?.length || 0) > 0) && (
          <div className="grid gap-4 md:grid-cols-2">
            <Card className="border-l-4 border-l-orange-500">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Clock className="h-5 w-5 text-orange-500" />
                    Pending Payments
                  </CardTitle>
                  <Link to="/admin/orders?advance_payment=pending">
                    <Button size="sm" variant="ghost">View All</Button>
                  </Link>
                </div>
              </CardHeader>
              <CardContent>
                {pendingAdvanceLoading ? (
                  <Skeleton className="h-32 w-full" />
                ) : (pendingAdvanceOrders?.length || 0) > 0 ? (
                  <div className="space-y-3">
                    {pendingAdvanceOrders?.map((order) => (
                      <Link key={order.id} to={`/admin/orders?advance_payment=pending`} className="flex items-center justify-between p-3 rounded-lg bg-orange-50 dark:bg-orange-950/20 hover:bg-orange-100 dark:hover:bg-orange-950/40 transition-colors">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-sm font-medium">{order.order_number}</span>
                            <Badge variant="outline" className="text-xs">{STATUS_LABELS[order.status] || order.status}</Badge>
                          </div>
                          <div className="text-sm text-muted-foreground truncate">{order.customer_name} • {order.customer_phone}</div>
                        </div>
                        <div className="text-right">
                          <div className="font-medium text-orange-600">৳{order.advance_payment_amount?.toLocaleString() || 0}</div>
                          <div className="text-xs text-muted-foreground">{format(new Date(order.created_at), 'MMM dd, HH:mm')}</div>
                        </div>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-6 text-muted-foreground text-sm">
                    <CheckCircle className="h-8 w-8 mx-auto mb-2 text-green-500" />
                    No pending payments
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="border-l-4 border-l-red-500">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <AlertTriangle className="h-5 w-5 text-red-500" />
                    Failed Payments
                  </CardTitle>
                  <Link to="/admin/orders?advance_payment=failed">
                    <Button size="sm" variant="ghost">View All</Button>
                  </Link>
                </div>
              </CardHeader>
              <CardContent>
                {failedAdvanceLoading ? (
                  <Skeleton className="h-32 w-full" />
                ) : (failedAdvanceOrders?.length || 0) > 0 ? (
                  <div className="space-y-3">
                    {failedAdvanceOrders?.map((order) => (
                      <Link key={order.id} to={`/admin/orders?advance_payment=failed`} className="flex items-center justify-between p-3 rounded-lg bg-red-50 dark:bg-red-950/20 hover:bg-red-100 dark:hover:bg-red-950/40 transition-colors">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-sm font-medium">{order.order_number}</span>
                            <Badge variant="destructive" className="text-xs">Failed</Badge>
                          </div>
                          <div className="text-sm text-muted-foreground truncate">{order.customer_name} • {order.customer_phone}</div>
                        </div>
                        <div className="text-right">
                          <div className="font-medium text-red-600">৳{order.advance_payment_amount?.toLocaleString() || 0}</div>
                          <div className="text-xs text-muted-foreground">{format(new Date(order.created_at), 'MMM dd, HH:mm')}</div>
                        </div>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-6 text-muted-foreground text-sm">
                    <CheckCircle className="h-8 w-8 mx-auto mb-2 text-green-500" />
                    No failed payments
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        <Separator />

        {/* Charts are mounted only when this below-fold section approaches the viewport. */}
        <LazyMount minHeight={1150} rootMargin="250px">
          <Suspense fallback={<Skeleton className="h-[700px] w-full" />}>
            <DashboardCharts timeRange={timeRange} />
          </Suspense>
        </LazyMount>
        <Separator />

        {/* Order Status Grid */}
        <div>
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <CheckCircle className="h-5 w-5" />
            Order Status Overview
          </h3>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
            <StatCard title="Pending" value={orderStats?.pending || 0} icon={Clock} isLoading={ordersLoading} />
            <StatCard title="Confirmed" value={orderStats?.confirmed || 0} icon={CheckCircle} isLoading={ordersLoading} />
            <StatCard title="Shipped" value={orderStats?.shipped || 0} icon={Truck} isLoading={ordersLoading} />
            <StatCard title="Delivered" value={orderStats?.delivered || 0} icon={CheckCircle} isLoading={ordersLoading} variant="success" />
            <StatCard title="Flagged" value={orderStats?.flagged || 0} icon={AlertTriangle} isLoading={ordersLoading} variant={(orderStats?.flagged || 0) > 0 ? 'danger' : 'default'} />
          </div>
        </div>

        {/* Low Stock Alerts */}
        <div>
          <div className="flex items-center gap-2 mb-4">
            <PackageX className="h-5 w-5 text-destructive" />
            <h3 className="text-lg font-semibold">Low Stock Alerts</h3>
            {lowStockItems && lowStockItems.length > 0 && (
              <Badge variant="destructive">{lowStockItems.length}</Badge>
            )}
          </div>
          <Card>
            <CardContent className="p-0">
              {lowStockLoading ? (
                <div className="p-6"><Skeleton className="h-32 w-full" /></div>
              ) : lowStockItems && lowStockItems.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Product</TableHead>
                      <TableHead>Size</TableHead>
                      <TableHead className="text-right">Stock</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {lowStockItems.map((item: any) => {
                      const variantLabel = [item.size?.name, item.color?.name].filter(Boolean).join(' / ') || 'Default';
                      return (
                        <TableRow key={item.id}>
                          <TableCell>
                            <Link to="/admin/products" className="hover:underline text-primary">
                              {(item.products as { name_en: string }).name_en}
                            </Link>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">{variantLabel}</Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <Badge variant={item.stock === 0 ? 'destructive' : 'secondary'}>
                              {item.stock === 0 ? 'Out of Stock' : `${item.stock} left`}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              ) : (
                <div className="p-6 text-center text-muted-foreground">
                  <CheckCircle className="h-8 w-8 mx-auto mb-2 text-primary" />
                  <p>All products are well stocked!</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AdminLayout>
  );
};

export default Dashboard;
