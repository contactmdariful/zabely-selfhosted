import { format } from '@/lib/bdDate';
import type { FinanceSeriesRow, SeriesBy } from '@/hooks/useFinance';

const at = (day: string) => new Date(`${day}T00:00:00+06:00`);

/** "Sat 26 Dec" · "20 Dec – 26 Dec" · "Dec 2026" */
export function periodLabel(r: Pick<FinanceSeriesRow, 'start' | 'end'>, by: SeriesBy): string {
  if (by === 'month') return format(at(r.start), 'MMM yyyy');
  if (by === 'week') return `${format(at(r.start), 'd MMM')} – ${format(at(r.end), 'd MMM')}`;
  return format(at(r.start), 'EEE d MMM');
}

export const margin = (profit: number, revenue: number): number | null => (revenue > 0 ? Math.round((profit / revenue) * 1000) / 10 : null);

/** Percent change from `before` to `now`; null when there is nothing to compare with. */
export const change = (now: number, before: number): number | null => (before ? Math.round(((now - before) / Math.abs(before)) * 1000) / 10 : null);

/** The same length of time right before [from, to]. */
export function previousRange(from: string, to: string): { from: string; to: string } {
  const days = Math.round((at(to).getTime() - at(from).getTime()) / 86_400_000) + 1;
  const end = new Date(at(from).getTime() - 86_400_000);
  const start = new Date(end.getTime() - (days - 1) * 86_400_000);
  return { from: format(start, 'yyyy-MM-dd'), to: format(end, 'yyyy-MM-dd') };
}
