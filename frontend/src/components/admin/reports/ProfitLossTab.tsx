import { useProfitLossReport, type DateRange } from '@/hooks/useReports';
import { exportToCsv } from '@/lib/exportCsv';
import { exportToPdf } from '@/lib/exportPdf';
import ReportDateFilter from './ReportDateFilter';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Cell } from 'recharts';
import { TrendingUp, TrendingDown, DollarSign, Wallet, Receipt, BarChart3, Truck, Tag, ShoppingBag, Package } from 'lucide-react';
import { useState, useMemo } from 'react';

interface Props {
  dateRange: DateRange;
  onDateChange: (r: DateRange) => void;
}

const StatCard = ({ label, value, icon: Icon, color }: { label: string; value: number; icon: any; color: string }) => (
  <Card>
    <CardContent className="p-4 flex items-center gap-3">
      <div className={`h-10 w-10 rounded-lg flex items-center justify-center ${color}`}>
        <Icon className="h-5 w-5 text-white" />
      </div>
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-lg font-bold">৳{value.toLocaleString()}</p>
      </div>
    </CardContent>
  </Card>
);

const barChartConfig = {
  amount: { label: 'Amount (৳)', color: 'hsl(var(--primary))' },
};

const BAR_COLORS: Record<string, string> = {
  'Product Revenue': 'hsl(221, 83%, 53%)',
  Shipping: 'hsl(199, 89%, 48%)',
  Discount: 'hsl(38, 92%, 50%)',
  'Cost of Goods': 'hsl(25, 95%, 53%)',
  'Other Income': 'hsl(262, 83%, 58%)',
  Expenses: 'hsl(0, 84%, 60%)',
  'Net Profit': 'hsl(142, 71%, 45%)',
};

const ProfitLossTab = ({ dateRange, onDateChange }: Props) => {
  const [search, setSearch] = useState('');
  const { data, isLoading } = useProfitLossReport(dateRange);

  const handleExport = () => {
    if (!data) return;
    exportToCsv('profit-loss-report', [
      { item: 'Product Revenue', amount: data.productRevenue },
      { item: 'Shipping Revenue', amount: data.shippingRevenue },
      { item: 'Discount', amount: data.discountTotal },
      { item: 'Total Revenue', amount: data.revenue },
      { item: 'Cost of Goods', amount: data.costOfGoods },
      { item: 'Gross Profit', amount: data.grossProfit },
      { item: 'Other Income', amount: data.otherIncome },
      { item: 'Total Expenses', amount: data.totalExpenses },
      { item: 'Net Profit', amount: data.netProfit },
    ], [
      { key: 'item', label: 'Item' },
      { key: 'amount', label: 'Amount (৳)' },
    ]);
  };

  const barData = useMemo(() => {
    if (!data) return [];
    return [
      { name: 'Product Revenue', amount: data.productRevenue, fill: BAR_COLORS['Product Revenue'] },
      { name: 'Shipping', amount: data.shippingRevenue, fill: BAR_COLORS['Shipping'] },
      { name: 'Discount', amount: data.discountTotal, fill: BAR_COLORS['Discount'] },
      { name: 'Cost of Goods', amount: data.costOfGoods, fill: BAR_COLORS['Cost of Goods'] },
      { name: 'Other Income', amount: data.otherIncome, fill: BAR_COLORS['Other Income'] },
      { name: 'Expenses', amount: data.totalExpenses, fill: BAR_COLORS['Expenses'] },
      { name: 'Net Profit', amount: data.netProfit, fill: BAR_COLORS['Net Profit'] },
    ];
  }, [data]);

  if (isLoading) return <div className="space-y-4"><Skeleton className="h-8 w-full" /><Skeleton className="h-40 w-full" /></div>;

  const d = data!;

  return (
    <div className="space-y-4 report-print-area">
      <ReportDateFilter
        dateRange={dateRange}
        onDateChange={onDateChange}
        search={search}
        onSearchChange={setSearch}
        onExport={handleExport}
        onExportPdf={() => exportToPdf('Profit & Loss Report')}
        hideSearch
      />

      <p className="text-xs text-muted-foreground">* Only confirmed / shipped / delivered orders are counted ({d.orderCount} orders). Pending, cancelled, returned and abandoned orders are excluded.</p>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="Product Revenue" value={d.productRevenue} icon={ShoppingBag} color="bg-blue-500" />
        <StatCard label="Shipping Revenue" value={d.shippingRevenue} icon={Truck} color="bg-cyan-500" />
        <StatCard label="Discount" value={d.discountTotal} icon={Tag} color="bg-amber-500" />
        <StatCard label="Cost of Goods" value={d.costOfGoods} icon={Package} color="bg-orange-500" />
        <StatCard label="Gross Profit" value={d.grossProfit} icon={TrendingUp} color="bg-emerald-500" />
        <StatCard label="Other Income" value={d.otherIncome} icon={Wallet} color="bg-purple-500" />
        <StatCard label="Expenses" value={d.totalExpenses} icon={TrendingDown} color="bg-red-500" />
        <StatCard label="Net Profit" value={d.netProfit} icon={BarChart3} color={d.netProfit >= 0 ? 'bg-emerald-600' : 'bg-red-600'} />
      </div>

      {barData.length > 0 && (
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-3">
              <BarChart3 className="h-4 w-4 text-primary" />
              <h3 className="font-semibold text-sm">Revenue vs Expenses Summary</h3>
            </div>
            <ChartContainer config={barChartConfig} className="h-[280px] w-full">
              <BarChart data={barData} layout="vertical" margin={{ top: 5, right: 30, left: 100, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={(v) => `৳${(v / 1000).toFixed(0)}k`} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={95} />
                <ChartTooltip content={<ChartTooltipContent formatter={(value) => `৳${Number(value).toLocaleString()}`} />} />
                <Bar dataKey="amount" radius={[0, 4, 4, 0]} barSize={22}>
                  {barData.map((entry, i) => (
                    <Cell key={i} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
      )}

      <div className="grid md:grid-cols-2 gap-4">
        <Card>
          <CardContent className="p-4">
            <h3 className="font-semibold text-sm mb-3">Other Income ({d.incomes.length})</h3>
            <Table>
              <TableHeader><TableRow><TableHead>Description</TableHead><TableHead>Category</TableHead><TableHead className="text-right">Amount</TableHead></TableRow></TableHeader>
              <TableBody>
                {d.incomes.length === 0 ? (
                  <TableRow><TableCell colSpan={3} className="text-center text-muted-foreground">No income records</TableCell></TableRow>
                ) : d.incomes.map((i: any, idx: number) => (
                  <TableRow key={idx}>
                    <TableCell className="text-xs">{i.description || '-'}</TableCell>
                    <TableCell className="text-xs">{i.income_categories?.name_en || '-'}</TableCell>
                    <TableCell className="text-xs text-right">৳{Number(i.amount).toLocaleString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <h3 className="font-semibold text-sm mb-3">Expenses ({d.expenses.length})</h3>
            <Table>
              <TableHeader><TableRow><TableHead>Description</TableHead><TableHead>Category</TableHead><TableHead className="text-right">Amount</TableHead></TableRow></TableHeader>
              <TableBody>
                {d.expenses.length === 0 ? (
                  <TableRow><TableCell colSpan={3} className="text-center text-muted-foreground">No expense records</TableCell></TableRow>
                ) : d.expenses.map((e: any, idx: number) => (
                  <TableRow key={idx}>
                    <TableCell className="text-xs">{e.description || '-'}</TableCell>
                    <TableCell className="text-xs">{e.expense_categories?.name_en || '-'}</TableCell>
                    <TableCell className="text-xs text-right">৳{Number(e.amount).toLocaleString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default ProfitLossTab;
