import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import Inventory from './Inventory';

vi.mock('@/components/admin/AdminLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock('@/components/admin/InventoryAnalytics', () => ({ default: () => <div /> }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

const variants = [
  { id: 'v1', product_id: 'p1', size_id: null, color_id: null, stock: 12, products: { id: 'p1', name_en: 'Shoe Organizer Rack', sku: 'RACK-1', is_active: true }, sizes: null, colors: null },
  { id: 'v2', product_id: 'p2', size_id: null, color_id: 'c1', stock: 0, products: { id: 'p2', name_en: 'Jhury', sku: null, is_active: true }, sizes: null, colors: { id: 'c1', name: 'Red', hex_code: '#f00' } },
];
const flow = [{ variant_id: 'v1', held: 1, held_pending: 0, held_confirmed: 1, in_transit: 16, awaiting_return: 2 }];

vi.mock('@/integrations/supabase/client', () => {
  const chain = (data: unknown): Record<string, unknown> => {
    const c: Record<string, unknown> = { then: (r: (v: unknown) => void) => r({ data, error: null }) };
    for (const m of ['select', 'eq', 'order', 'limit', 'in', 'neq']) c[m] = () => c;
    return c;
  };
  return { supabase: {
    from: (t: string) => chain(t === 'product_variants' ? variants : []),
    rpc: async (name: string) => ({ data: name === 'admin_stock_flow' ? flow : [], error: null }),
    functions: { invoke: async () => ({ data: {}, error: null }) },
  } };
});

describe('Inventory page', () => {
  it('shows the warehouse total with in-transit and return chips in both the table and the phone cards', async () => {
    render(<QueryClientProvider client={new QueryClient()}><Inventory /></QueryClientProvider>);
    await waitFor(() => expect(screen.getAllByText('Shoe Organizer Rack').length).toBe(2)); // table row + phone card
    expect(screen.getAllByText('13').length).toBeGreaterThanOrEqual(2); // 12 free + 1 waiting to ship
    expect(screen.getAllByText('ইন ট্রানজিট').length).toBe(2);
    expect(screen.getAllByText('16').length).toBe(2);
    expect(screen.getAllByText('নতুন অর্ডারের জন্য শেষ').length).toBe(2);
    fireEvent.click(screen.getAllByText('ইন ট্রানজিট')[0]);
    expect(await screen.findByText('ইন ট্রানজিট অর্ডার')).toBeTruthy();
  });
});
