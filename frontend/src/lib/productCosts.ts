import { supabase } from '@/integrations/supabase/client';

/**
 * Purchase cost is staff-only (public.staff_product_costs checks the staff role); the products
 * table no longer exposes cost_price to customers. Returns product id → cost (null when unset).
 */
export async function fetchProductCosts(productIds?: readonly string[]): Promise<Map<string, number | null>> {
  const ids = productIds ? [...new Set(productIds)] : null;
  if (ids && ids.length === 0) return new Map();
  const { data, error } = await supabase.rpc('staff_product_costs' as never, { _product_ids: ids } as never);
  if (error) throw error;
  const rows = (data ?? []) as Array<{ product_id: string; cost_price: number | string | null }>;
  return new Map(rows.map((r) => [r.product_id, r.cost_price == null ? null : Number(r.cost_price)]));
}

/** Adds cost_price to product rows (same field name the admin screens already use). */
export async function withProductCosts<T extends { id: string }>(rows: T[]): Promise<Array<T & { cost_price: number | null }>> {
  const costs = await fetchProductCosts(rows.map((r) => r.id));
  return rows.map((r) => ({ ...r, cost_price: costs.get(r.id) ?? null }));
}
