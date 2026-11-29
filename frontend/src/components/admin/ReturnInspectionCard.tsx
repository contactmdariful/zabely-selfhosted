import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { PackageCheck, Loader2 } from 'lucide-react';

interface Props {
  orderId: string;
  /** Order status before receipt; shown so staff know what is being converted to Returned. */
  status?: string;
  items: { id: string; product_name: string; quantity: number; size?: string | null; color?: string | null }[];
}

type Row = { good: number; damaged: number; note: string };

const ReturnInspectionCard = ({ orderId, items, status }: Props) => {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [rows, setRows] = useState<Record<string, Row>>({});
  const [saving, setSaving] = useState(false);

  const { data: done = [] } = useQuery({
    queryKey: ['return-inspections', orderId],
    queryFn: async () => {
      const { data, error } = await (supabase as any).from('return_inspections').select('*').eq('order_id', orderId);
      if (error) throw error;
      return data as { order_item_id: string; good_qty: number; damaged_qty: number; note: string | null; restocked: boolean }[];
    },
  });

  const doneMap = new Map(done.map((d) => [d.order_item_id, d]));
  const pending = items.filter((i) => !doneMap.has(i.id));
  const row = (id: string, qty: number): Row => rows[id] ?? { good: qty, damaged: 0, note: '' };
  const set = (id: string, qty: number, patch: Partial<Row>) => setRows((r) => ({ ...r, [id]: { ...row(id, qty), ...patch } }));

  const save = async () => {
    setSaving(true);
    const payload = pending.map((i) => {
      const r = row(i.id, i.quantity);
      return { order_item_id: i.id, good_qty: r.good, damaged_qty: r.damaged, note: r.note };
    });
    const { data, error } = await (supabase as any).rpc('staff_receive_return', { _order_id: orderId, _items: payload });
    setSaving(false);
    if (error) {
      toast({ title: 'Could not mark return received', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: 'Return received', description: `Order is now Returned · ${data?.restocked ?? 0} item(s) back in stock` });
    qc.invalidateQueries({ queryKey: ['return-inspections', orderId] });
    qc.invalidateQueries({ queryKey: ['order', orderId] });
    qc.invalidateQueries({ queryKey: ['admin-orders'] });
    qc.invalidateQueries({ queryKey: ['admin-dashboard-summary'] });
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          <PackageCheck className="h-4 w-4" /> Return Received
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {status && status !== 'returned' && pending.length > 0 && (
          <p className="text-sm text-muted-foreground">
            The parcel is back in your hands? Saving marks this {status === 'cancelled' ? 'cancelled' : 'partial delivered'} order as
            Returned and puts the good items back in stock. No SMS is sent to the customer.
          </p>
        )}
        {items.map((i) => {
          const d = doneMap.get(i.id);
          const r = row(i.id, i.quantity);
          return (
            <div key={i.id} className="rounded-md border p-3 space-y-2">
              <div className="text-sm font-medium">
                {i.product_name} {[i.size, i.color].filter(Boolean).join(' / ')} × {i.quantity}
              </div>
              {d ? (
                <p className="text-sm text-muted-foreground">
                  Good {d.good_qty} · Damaged {d.damaged_qty} · {d.restocked ? 'Restocked' : 'Not restocked'}
                  {d.note ? ` · ${d.note}` : ''}
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  <label className="text-xs">Good
                    <Input type="number" min={0} max={i.quantity} value={r.good}
                      onChange={(e) => set(i.id, i.quantity, { good: Math.max(0, Number(e.target.value)) })} />
                  </label>
                  <label className="text-xs">Damaged
                    <Input type="number" min={0} max={i.quantity} value={r.damaged}
                      onChange={(e) => set(i.id, i.quantity, { damaged: Math.max(0, Number(e.target.value)) })} />
                  </label>
                  <label className="text-xs">Note
                    <Input value={r.note} onChange={(e) => set(i.id, i.quantity, { note: e.target.value })} />
                  </label>
                </div>
              )}
            </div>
          );
        })}
        {pending.length > 0 ? (
          <Button className="w-full" onClick={save} disabled={saving}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Mark return received & restock good items
          </Button>
        ) : (
          <p className="text-sm text-muted-foreground">All items inspected. Stock is updated only once.</p>
        )}
      </CardContent>
    </Card>
  );
};

export default ReturnInspectionCard;
