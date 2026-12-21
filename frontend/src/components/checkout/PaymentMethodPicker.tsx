import { Banknote } from 'lucide-react';
import ProviderBadge from '@/components/ProviderBadge';
import { usePaymentProviders } from '@/lib/onlinePayment';
import { cn } from '@/lib/utils';

/**
 * Cash on Delivery is always offered as a slim row; each online provider the store owner switched on is a
 * compact tile beside the others (logo only), three per row.
 */
export default function PaymentMethodPicker({ value, onChange, disabled }: { value: string; onChange: (v: string) => void; disabled?: boolean }) {
  const { data: providers = [] } = usePaymentProviders();
  return (
    <div className="space-y-1.5" data-testid="payment-method-picker" role="radiogroup" aria-label="পেমেন্ট পদ্ধতি">
      <p className="text-xs font-bold">পেমেন্ট পদ্ধতি <span className="text-destructive">*</span></p>
      <button type="button" role="radio" aria-checked={value === 'cod'} disabled={disabled} onClick={() => onChange('cod')}
        className={cn('flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left transition-colors focus:outline-none touch-manipulation',
          value === 'cod' ? 'border-2 border-emerald-500 bg-emerald-50/60' : 'border border-border bg-background hover:border-muted-foreground/40', disabled && 'opacity-60')}>
        <span className={cn('h-3.5 w-3.5 shrink-0 rounded-full bg-white', value === 'cod' ? 'border-[4px] border-emerald-500' : 'border border-muted-foreground/40')} />
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-emerald-100 text-emerald-600"><Banknote className="h-3.5 w-3.5" aria-hidden /></span>
        <span className="text-sm font-bold">ক্যাশ অন ডেলিভারি</span>
      </button>
      {providers.length > 0 && (
        <div className="grid grid-cols-3 gap-2">
          {providers.map((p) => (
            <button key={p.id} type="button" role="radio" aria-checked={value === p.id} disabled={disabled} onClick={() => onChange(p.id)} title={p.label}
              className={cn('flex min-h-10 items-center justify-center rounded-xl px-2 py-1.5 transition-colors focus:outline-none touch-manipulation',
                value === p.id ? 'border-2 border-primary bg-primary/5' : 'border border-border bg-background hover:border-muted-foreground/40', disabled && 'opacity-60')}>
              <ProviderBadge id={p.id} label={p.label} logoUrl={p.logo_url} className="h-6 max-w-[80px] min-w-0 px-1.5 text-[10px]" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
