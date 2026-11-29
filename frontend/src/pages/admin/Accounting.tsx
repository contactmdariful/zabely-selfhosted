import { useState } from 'react';
import { format, startOfMonth, endOfMonth, subMonths } from '@/lib/bdDate';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import AdminLayout from '@/components/admin/AdminLayout';
import AdminPageHeader from '@/components/admin/AdminPageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Skeleton } from '@/components/ui/skeleton';
import { useAccountingStats, useMonthlyProfitTrend, useTodayStats } from '@/hooks/useAccountingStats';
import { 
  TrendingUp, 
  TrendingDown, 
  DollarSign, 
  ShoppingCart, 
  Wallet, 
  Calculator,
  CalendarIcon,
  PiggyBank,
  Receipt
} from 'lucide-react';
import { cn } from '@/lib/utils';

const COLORS = ['hsl(var(--primary))', 'hsl(var(--chart-2))', 'hsl(var(--chart-3))', 'hsl(var(--chart-4))', 'hsl(var(--chart-5))', '#6366f1', '#8b5cf6', '#d946ef'];

const Accounting = () => {
  const today = new Date();
  const [dateRange, setDateRange] = useState({
    startDate: format(startOfMonth(today), 'yyyy-MM-dd'),
    endDate: format(endOfMonth(today), 'yyyy-MM-dd'),
  });
  
  const { data: stats, isLoading } = useAccountingStats(dateRange);
  const { data: todayStats } = useTodayStats();
  const { data: trendData, isLoading: trendLoading } = useMonthlyProfitTrend(6);

  const handlePresetRange = (preset: string) => {
    const now = new Date();
    switch (preset) {
      case 'today':
        setDateRange({
          startDate: format(now, 'yyyy-MM-dd'),
          endDate: format(now, 'yyyy-MM-dd'),
        });
        break;
      case 'this-month':
        setDateRange({
          startDate: format(startOfMonth(now), 'yyyy-MM-dd'),
          endDate: format(endOfMonth(now), 'yyyy-MM-dd'),
        });
        break;
      case 'last-month':
        const lastMonth = subMonths(now, 1);
        setDateRange({
          startDate: format(startOfMonth(lastMonth), 'yyyy-MM-dd'),
          endDate: format(endOfMonth(lastMonth), 'yyyy-MM-dd'),
        });
        break;
      case 'last-3-months':
        setDateRange({
          startDate: format(startOfMonth(subMonths(now, 2)), 'yyyy-MM-dd'),
          endDate: format(endOfMonth(now), 'yyyy-MM-dd'),
        });
        break;
    }
  };

  return (
    <AdminLayout>
      <AdminPageHeader
        title="Accounting Dashboard"
        description="লাভ-লস এবং আর্থিক হিসাব"
      />

      {/* Date Range Selector */}
      <div className="flex flex-wrap gap-2 mb-6">
        <Button 
          variant="outline" 
          size="sm"
          onClick={() => handlePresetRange('today')}
        >
          Today
        </Button>
        <Button 
          variant="outline" 
          size="sm"
          onClick={() => handlePresetRange('this-month')}
        >
          This Month
        </Button>
        <Button 
          variant="outline" 
          size="sm"
          onClick={() => handlePresetRange('last-month')}
        >
          Last Month
        </Button>
        <Button 
          variant="outline" 
          size="sm"
          onClick={() => handlePresetRange('last-3-months')}
        >
          Last 3 Months
        </Button>
        <div className="flex items-center gap-2 ml-auto text-sm text-muted-foreground">
          <CalendarIcon className="h-4 w-4" />
          {format(new Date(dateRange.startDate), 'dd MMM')} - {format(new Date(dateRange.endDate), 'dd MMM yyyy')}
        </div>
      </div>

      {/* Today's Quick Stats */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-6">
        <Card className="bg-gradient-to-br from-green-50 to-green-100 dark:from-green-950 dark:to-green-900 border-green-200 dark:border-green-800">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-green-600 dark:text-green-400">Today's Profit</p>
                <p className="text-2xl font-bold text-green-700 dark:text-green-300">
                  ৳{todayStats?.netProfit?.toLocaleString() || 0}
                </p>
              </div>
              <div className="p-3 bg-green-200 dark:bg-green-800 rounded-full">
                <PiggyBank className="h-6 w-6 text-green-700 dark:text-green-300" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-950 dark:to-blue-900 border-blue-200 dark:border-blue-800">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-blue-600 dark:text-blue-400">Today's Sales</p>
                <p className="text-2xl font-bold text-blue-700 dark:text-blue-300">
                  ৳{todayStats?.totalRevenue?.toLocaleString() || 0}
                </p>
              </div>
              <div className="p-3 bg-blue-200 dark:bg-blue-800 rounded-full">
                <ShoppingCart className="h-6 w-6 text-blue-700 dark:text-blue-300" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Today's Orders</p>
                <p className="text-2xl font-bold">{todayStats?.orderCount || 0}</p>
              </div>
              <div className="p-3 bg-muted rounded-full">
                <Receipt className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Profit Margin</p>
                <p className="text-2xl font-bold">{todayStats?.profitMargin?.toFixed(1) || 0}%</p>
              </div>
              <div className="p-3 bg-muted rounded-full">
                <Calculator className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Period Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 mb-6">
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">Total Revenue</p>
              {isLoading ? (
                <Skeleton className="h-8 w-24" />
              ) : (
                <p className="text-2xl font-bold">৳{stats?.totalRevenue?.toLocaleString()}</p>
              )}
              <p className="text-xs text-muted-foreground">{stats?.orderCount || 0} orders</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">Total Cost</p>
              {isLoading ? (
                <Skeleton className="h-8 w-24" />
              ) : (
                <p className="text-2xl font-bold text-red-600">৳{stats?.totalCost?.toLocaleString()}</p>
              )}
              <p className="text-xs text-muted-foreground">Product costs</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">Gross Profit</p>
              {isLoading ? (
                <Skeleton className="h-8 w-24" />
              ) : (
                <p className={cn("text-2xl font-bold", stats?.grossProfit && stats.grossProfit >= 0 ? 'text-green-600' : 'text-red-600')}>
                  ৳{stats?.grossProfit?.toLocaleString()}
                </p>
              )}
              <p className="text-xs text-muted-foreground">Revenue - Cost</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">Other Income</p>
              {isLoading ? (
                <Skeleton className="h-8 w-24" />
              ) : (
                <p className="text-2xl font-bold text-blue-600">৳{stats?.otherIncome?.toLocaleString()}</p>
              )}
              <p className="text-xs text-muted-foreground">Extra earnings</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">Total Expenses</p>
              {isLoading ? (
                <Skeleton className="h-8 w-24" />
              ) : (
                <p className="text-2xl font-bold text-orange-600">৳{stats?.totalExpenses?.toLocaleString()}</p>
              )}
              <p className="text-xs text-muted-foreground">Operational costs</p>
            </div>
          </CardContent>
        </Card>

        <Card className={cn(
          "border-2",
          stats?.netProfit && stats.netProfit >= 0 
            ? 'border-green-500 bg-green-50 dark:bg-green-950' 
            : 'border-red-500 bg-red-50 dark:bg-red-950'
        )}>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">Net Profit</p>
              {isLoading ? (
                <Skeleton className="h-8 w-24" />
              ) : (
                <div className="flex items-center gap-2">
                  <p className={cn("text-2xl font-bold", stats?.netProfit && stats.netProfit >= 0 ? 'text-green-600' : 'text-red-600')}>
                    ৳{stats?.netProfit?.toLocaleString()}
                  </p>
                  {stats?.netProfit && stats.netProfit >= 0 ? (
                    <TrendingUp className="h-5 w-5 text-green-600" />
                  ) : (
                    <TrendingDown className="h-5 w-5 text-red-600" />
                  )}
                </div>
              )}
              <p className="text-xs text-muted-foreground">{stats?.profitMargin?.toFixed(1) || 0}% margin</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid gap-6 md:grid-cols-2 mb-6">
        {/* Profit Trend Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Monthly Profit Trend</CardTitle>
          </CardHeader>
          <CardContent>
            {trendLoading ? (
              <Skeleton className="h-[300px] w-full" />
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <AreaChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `৳${(v / 1000).toFixed(0)}k`} />
                  <Tooltip 
                    formatter={(value: number) => `৳${value.toLocaleString()}`}
                    labelStyle={{ fontWeight: 'bold' }}
                  />
                  <Area 
                    type="monotone" 
                    dataKey="revenue" 
                    stackId="1" 
                    stroke="hsl(var(--chart-1))" 
                    fill="hsl(var(--chart-1))" 
                    fillOpacity={0.3}
                    name="Revenue"
                  />
                  <Area 
                    type="monotone" 
                    dataKey="profit" 
                    stackId="2" 
                    stroke="hsl(var(--chart-2))" 
                    fill="hsl(var(--chart-2))" 
                    fillOpacity={0.6}
                    name="Profit"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Expense Breakdown */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Expense Breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-[300px] w-full" />
            ) : stats?.expensesByCategory && stats.expensesByCategory.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={stats.expensesByCategory}
                    dataKey="amount"
                    nameKey="category"
                    cx="50%"
                    cy="50%"
                    outerRadius={100}
                    label={({ category, percent }) => `${category}: ${(percent * 100).toFixed(0)}%`}
                    labelLine={false}
                  >
                    {stats.expensesByCategory.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value: number) => `৳${value.toLocaleString()}`} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-[300px] text-muted-foreground">
                No expenses recorded for this period
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Expense Table */}
      {stats?.expensesByCategory && stats.expensesByCategory.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Expense Summary by Category</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {stats.expensesByCategory.map((item, index) => (
                <div key={item.category} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                  <div className="flex items-center gap-3">
                    <div 
                      className="w-3 h-3 rounded-full" 
                      style={{ backgroundColor: COLORS[index % COLORS.length] }}
                    />
                    <span className="font-medium">{item.category}</span>
                  </div>
                  <span className="font-semibold">৳{item.amount.toLocaleString()}</span>
                </div>
              ))}
              <div className="flex items-center justify-between p-3 rounded-lg bg-primary/10 border-t-2">
                <span className="font-bold">Total</span>
                <span className="font-bold text-lg">৳{stats.totalExpenses.toLocaleString()}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </AdminLayout>
  );
};

export default Accounting;
