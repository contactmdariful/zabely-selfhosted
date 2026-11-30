import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import type { DashboardAnalytics } from '@/hooks/useDashboardAnalytics';

export const STATUS_COLORS: Record<string, string> = {
  pending: '#f59e0b', confirmed: '#3b82f6', shipped: '#8b5cf6', delivered: '#22c55e',
  cancelled: '#ef4444', returned: '#6b7280', partial_delivered: '#d97706', abandoned: '#06b6d4',
};
export const STATUS_NAMES: Record<string, string> = {
  pending: 'Pending', confirmed: 'Confirmed', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled',
  returned: 'Returned', partial_delivered: 'Partial delivered', abandoned: 'Incomplete',
};

const taka = (n: number) => `৳${Math.round(n).toLocaleString()}`;
const short = (n: number) => (n >= 100000 ? `৳${(n / 100000).toFixed(1)}L` : n >= 1000 ? `৳${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : `৳${n}`);
const tooltipStyle = { backgroundColor: 'hsl(var(--background))', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 12 };

interface Props { data?: DashboardAnalytics; loading: boolean; periodLabel: string }

/** Sales revenue by day (one measure, one axis); orders per day are in the tooltip. */
export function SalesRevenueChart({ data, loading, periodLabel }: Props) {
  const total = data?.revenue.value ?? 0;
  return (
    <Card className="lg:col-span-2">
      <CardHeader className="flex-row items-start justify-between space-y-0 pb-2">
        <div>
          <CardTitle className="text-base">Sales Revenue</CardTitle>
          <p className="text-xs text-muted-foreground">Confirmed, shipped and delivered orders · {periodLabel}</p>
        </div>
        <p className="text-right text-xl font-bold">{loading && !data ? <Skeleton className="h-7 w-24" /> : taka(total)}</p>
      </CardHeader>
      <CardContent className="pl-1 pr-3 sm:pl-2">
        {loading && !data ? <Skeleton className="h-[280px] w-full" /> : (
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart data={data?.daily || []} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="dashRevenueFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.25} />
                  <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="hsl(var(--border))" strokeDasharray="3 3" />
              <XAxis dataKey="date" tickLine={false} axisLine={false} fontSize={11} minTickGap={24} stroke="hsl(var(--muted-foreground))" />
              <YAxis tickFormatter={short} tickLine={false} axisLine={false} fontSize={11} width={52} stroke="hsl(var(--muted-foreground))" />
              <Tooltip contentStyle={tooltipStyle} cursor={{ stroke: 'hsl(var(--muted-foreground))', strokeDasharray: '3 3' }}
                formatter={(v: number, _n, item) => [`${taka(v)} · ${(item?.payload as { orders: number })?.orders ?? 0} orders`, 'Revenue']} />
              <Area type="monotone" dataKey="revenue" stroke="hsl(var(--primary))" strokeWidth={2} fill="url(#dashRevenueFill)"
                activeDot={{ r: 4, strokeWidth: 2, stroke: 'hsl(var(--background))' }} />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}

/** Orders in the period by status: donut with the total in the middle and a labelled legend. */
export function OrdersOverviewDonut({ data, loading, periodLabel }: Props) {
  const rows = data?.statusSplit || [];
  const total = rows.reduce((s, r) => s + r.value, 0);
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Orders Overview</CardTitle>
        <p className="text-xs text-muted-foreground">By status · {periodLabel}</p>
      </CardHeader>
      <CardContent>
        {loading && !data ? <Skeleton className="h-[280px] w-full" /> : total === 0 ? (
          <div className="grid h-[280px] place-items-center text-sm text-muted-foreground">No orders in this period</div>
        ) : (
          <div className="flex flex-col items-center gap-4 sm:flex-row lg:flex-col">
            <div className="relative h-[170px] w-[170px] shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={rows} dataKey="value" nameKey="status" innerRadius={56} outerRadius={80} paddingAngle={rows.length > 1 ? 2 : 0}
                    stroke="hsl(var(--background))" strokeWidth={2}>
                    {rows.map((r) => <Cell key={r.status} fill={STATUS_COLORS[r.status] || '#6b7280'} />)}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} formatter={(v: number, n: string) => [v, STATUS_NAMES[n] || n]} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-bold">{total}</span>
                <span className="text-[11px] text-muted-foreground">orders</span>
              </div>
            </div>
            <ul className="w-full space-y-1.5 text-sm">
              {rows.map((r) => (
                <li key={r.status}>
                  <Link to={r.status === 'abandoned' ? '/admin/orders?tab=abandoned' : `/admin/orders?status=${r.status}`}
                    className="flex items-center gap-2 rounded px-1 py-0.5 hover:bg-muted">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: STATUS_COLORS[r.status] || '#6b7280' }} />
                    <span className="min-w-0 flex-1 truncate">{STATUS_NAMES[r.status] || r.status}</span>
                    <span className="shrink-0 font-medium tabular-nums">{r.value}</span>
                    <span className="w-9 shrink-0 text-right text-xs text-muted-foreground tabular-nums">{Math.round((r.value / total) * 100)}%</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function OverviewCharts(props: Props) {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <SalesRevenueChart {...props} />
      <OrdersOverviewDonut {...props} />
    </div>
  );
}
