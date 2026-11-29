import { useQuery } from '@tanstack/react-query';
import { eachDayOfInterval, endOfDay, format, startOfDay, subDays } from '@/lib/bdDate';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, CreditCard, TrendingUp, Truck } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { isSaleStatus, SALE_STATUSES } from '@/lib/salesLogic';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';

const STATUS_COLORS: Record<string, string> = {
  pending: '#f59e0b', confirmed: '#3b82f6', shipped: '#8b5cf6', delivered: '#22c55e',
  cancelled: '#ef4444', returned: '#6b7280', partial_delivered: '#d97706', abandoned: '#06b6d4',
};

interface DashboardChartsProps {
  timeRange: '7d' | '30d' | '90d';
}

const DashboardCharts = ({ timeRange }: DashboardChartsProps) => {
  const getDateRange = () => {
    const end = endOfDay(new Date());
    const days = timeRange === '7d' ? 7 : timeRange === '30d' ? 30 : 90;
    return { start: startOfDay(subDays(new Date(), days - 1)), end };
  };

  // One request for the whole period instead of four separate fetches of the
  // same orders rows (revenue trend, status split, zone revenue, advance trend).
  const { data: ordersInRange, isLoading: ordersInRangeLoading } = useQuery({
    queryKey: ['admin-charts-orders', timeRange],
    queryFn: async () => {
      const { start, end } = getDateRange();
      const { data, error } = await supabase
        .from('orders')
        .select('total, created_at, status, shipping_zone, advance_payment_status')
        .eq('is_deleted', false)
        .gte('created_at', start.toISOString())
        .lte('created_at', end.toISOString());
      if (error) throw error;
      return data || [];
    },
    staleTime: 60_000,
  });

  const { start: rangeStart, end: rangeEnd } = getDateRange();
  const days = eachDayOfInterval({ start: rangeStart, end: rangeEnd });
  const rowsForDay = (date: Date) =>
    (ordersInRange || []).filter((order) => {
      const created = new Date(order.created_at);
      return created >= startOfDay(date) && created <= endOfDay(date);
    });

  const revenueTrendLoading = ordersInRangeLoading;
  const revenueTrendData = ordersInRange
    ? days.map((date) => {
        const rows = rowsForDay(date);
        return {
          date: format(date, 'MMM dd'),
          revenue: rows
            .filter((order) => isSaleStatus(order.status))
            .reduce((sum, order) => sum + Number(order.total), 0),
          orders: rows.length,
        };
      })
    : undefined;

  const orderStatusLoading = ordersInRangeLoading;
  const orderStatusData = ordersInRange
    ? Object.entries(
        ordersInRange.reduce<Record<string, number>>((all, order) => {
          all[order.status] = (all[order.status] || 0) + 1;
          return all;
        }, {}),
      ).map(([status, value]) => ({
        name: status.charAt(0).toUpperCase() + status.slice(1),
        value,
        color: STATUS_COLORS[status] || '#6b7280',
      }))
    : undefined;

  const revenueByZoneLoading = ordersInRangeLoading;
  const revenueByZoneData = (() => {
    if (!ordersInRange) return undefined;
    const sales = ordersInRange.filter((order) => SALE_STATUSES.includes(order.status as never));
    const inside = sales.filter((order) => order.shipping_zone === 'inside_dhaka');
    const outside = sales.filter((order) => order.shipping_zone === 'outside_dhaka');
    const insideRevenue = inside.reduce((sum, order) => sum + Number(order.total), 0);
    const outsideRevenue = outside.reduce((sum, order) => sum + Number(order.total), 0);
    const totalRevenue = insideRevenue + outsideRevenue;
    return {
      chartData: [
        { name: 'Inside Dhaka', value: insideRevenue, color: 'hsl(var(--primary))' },
        { name: 'Outside Dhaka', value: outsideRevenue, color: 'hsl(var(--chart-2))' },
      ],
      summary: {
        insideRevenue, outsideRevenue, insideOrders: inside.length, outsideOrders: outside.length, totalRevenue,
        insidePercent: totalRevenue ? Math.round((insideRevenue / totalRevenue) * 100) : 0,
        outsidePercent: totalRevenue ? Math.round((outsideRevenue / totalRevenue) * 100) : 0,
      },
    };
  })();

  const advanceLoading = ordersInRangeLoading;
  const advanceData = ordersInRange
    ? days.map((date) => {
        const rows = rowsForDay(date).filter(
          (order) => order.advance_payment_status !== 'not_required',
        );
        return {
          date: format(date, 'MMM dd'),
          paid: rows.filter((order) => order.advance_payment_status === 'paid').length,
          pending: rows.filter((order) => order.advance_payment_status === 'pending').length,
          failed: rows.filter((order) => order.advance_payment_status === 'failed').length,
        };
      })
    : undefined;

  const { data: topProductsData, isLoading: topProductsLoading } = useQuery({
    queryKey: ['admin-top-products', timeRange],
    queryFn: async () => {
      const { start, end } = getDateRange();
      const { data, error } = await supabase.from('order_items')
        .select('product_id, product_name, quantity, total, created_at')
        .gte('created_at', start.toISOString()).lte('created_at', end.toISOString());
      if (error) throw error;
      const products = new Map<string, { name: string; quantity: number; revenue: number }>();
      (data || []).forEach((item) => {
        const current = products.get(item.product_id) || { name: item.product_name, quantity: 0, revenue: 0 };
        current.quantity += item.quantity;
        current.revenue += Number(item.total);
        products.set(item.product_id, current);
      });
      return [...products.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5);
    },
    staleTime: 60_000,
  });




  const periodRevenue = revenueTrendData?.reduce((sum, row) => sum + row.revenue, 0) || 0;
  const periodOrders = revenueTrendData?.reduce((sum, row) => sum + row.orders, 0) || 0;
  const tooltipStyle = { backgroundColor: 'hsl(var(--background))', border: '1px solid hsl(var(--border))', borderRadius: '8px' };

  return <div>
    <h3 className="text-lg font-semibold mb-4 flex items-center gap-2"><BarChart3 className="h-5 w-5" />Analytics & Charts</h3>
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="lg:col-span-2"><CardHeader><CardTitle className="flex items-center gap-2"><TrendingUp className="h-5 w-5 text-primary" />Revenue Trend</CardTitle><p className="text-sm text-muted-foreground">Period total: ৳{periodRevenue.toLocaleString()} from {periodOrders} orders</p></CardHeader><CardContent>
        {revenueTrendLoading ? <Skeleton className="h-[300px] w-full" /> : revenueTrendData?.length ? <ResponsiveContainer width="100%" height={300}><AreaChart data={revenueTrendData}><CartesianGrid strokeDasharray="3 3" className="stroke-muted" /><XAxis dataKey="date" /><YAxis tickFormatter={(value) => `৳${value}`} /><Tooltip contentStyle={tooltipStyle} /><Area type="monotone" dataKey="revenue" stroke="hsl(var(--primary))" fill="hsl(var(--primary) / 0.2)" /></AreaChart></ResponsiveContainer> : <div className="h-[300px] grid place-items-center text-muted-foreground">No data available</div>}
      </CardContent></Card>
      <Card><CardHeader><CardTitle>Top Products</CardTitle></CardHeader><CardContent>{topProductsLoading ? <Skeleton className="h-[250px]" /> : topProductsData?.length ? <ResponsiveContainer width="100%" height={250}><BarChart data={topProductsData} layout="vertical"><XAxis type="number" /><YAxis type="category" dataKey="name" width={100} /><Tooltip contentStyle={tooltipStyle} /><Bar dataKey="revenue" fill="hsl(var(--primary))" /></BarChart></ResponsiveContainer> : <div className="h-[250px] grid place-items-center text-muted-foreground">No product data available</div>}</CardContent></Card>
      <Card><CardHeader><CardTitle>Order Status Distribution</CardTitle></CardHeader><CardContent>{orderStatusLoading ? <Skeleton className="h-[250px]" /> : orderStatusData?.length ? <ResponsiveContainer width="100%" height={250}><PieChart><Pie data={orderStatusData} innerRadius={50} outerRadius={80} dataKey="value">{orderStatusData.map((entry) => <Cell key={entry.name} fill={entry.color} />)}</Pie><Tooltip contentStyle={tooltipStyle} /><Legend /></PieChart></ResponsiveContainer> : <div className="h-[250px] grid place-items-center text-muted-foreground">No order data available</div>}</CardContent></Card>
      <Card className="lg:col-span-2"><CardHeader><CardTitle className="flex items-center gap-2"><Truck className="h-5 w-5" />Revenue by Zone</CardTitle></CardHeader><CardContent>{revenueByZoneLoading ? <Skeleton className="h-[280px]" /> : revenueByZoneData?.summary.totalRevenue ? <div className="grid md:grid-cols-2 gap-6"><ResponsiveContainer width="100%" height={220}><PieChart><Pie data={revenueByZoneData.chartData} innerRadius={50} outerRadius={80} dataKey="value">{revenueByZoneData.chartData.map((entry) => <Cell key={entry.name} fill={entry.color} />)}</Pie><Tooltip contentStyle={tooltipStyle} /><Legend /></PieChart></ResponsiveContainer><div className="space-y-4"><div className="p-4 rounded-lg bg-primary/10 border border-primary/20"><Badge variant="secondary">{revenueByZoneData.summary.insidePercent}%</Badge><div className="text-2xl font-bold text-primary">৳{revenueByZoneData.summary.insideRevenue.toLocaleString()}</div><div className="text-sm text-muted-foreground">{revenueByZoneData.summary.insideOrders} Inside Dhaka orders</div></div><div className="p-4 rounded-lg bg-muted"><Badge variant="secondary">{revenueByZoneData.summary.outsidePercent}%</Badge><div className="text-2xl font-bold">৳{revenueByZoneData.summary.outsideRevenue.toLocaleString()}</div><div className="text-sm text-muted-foreground">{revenueByZoneData.summary.outsideOrders} Outside Dhaka orders</div></div></div></div> : <div className="h-[280px] grid place-items-center text-muted-foreground">No sales in this period</div>}</CardContent></Card>
      <Card className="lg:col-span-2"><CardHeader><CardTitle className="flex items-center gap-2"><CreditCard className="h-5 w-5" />Advance Payment Trend</CardTitle></CardHeader><CardContent>{advanceLoading ? <Skeleton className="h-[300px]" /> : advanceData?.some((row) => row.paid || row.pending || row.failed) ? <ResponsiveContainer width="100%" height={300}><BarChart data={advanceData}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="date" /><YAxis allowDecimals={false} /><Tooltip contentStyle={tooltipStyle} /><Legend /><Bar dataKey="paid" stackId="a" fill="hsl(var(--chart-2))" /><Bar dataKey="pending" stackId="a" fill="hsl(var(--chart-4))" /><Bar dataKey="failed" stackId="a" fill="hsl(var(--destructive))" /></BarChart></ResponsiveContainer> : <div className="h-[300px] grid place-items-center text-muted-foreground">No advance payment data available</div>}</CardContent></Card>
    </div>
  </div>;
};

export default DashboardCharts;