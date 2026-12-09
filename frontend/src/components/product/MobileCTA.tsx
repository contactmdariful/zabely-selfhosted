import { Button } from '@/components/ui/button';
import { useCart } from '@/contexts/CartContext';
import { Loader2 } from 'lucide-react';
import { createPortal } from 'react-dom';
import { bnTaka } from '@/lib/bnNumber';
import { trackOrderButton } from '@/lib/clarityEvents';

interface MobileCTAProps {
  price: number;
  comparePrice?: number | null;
  savings?: number;
  freeShipping?: boolean;
  onBuyNow: () => void;
  /** Kept for callers; the phone bar has one action only (order). */
  onAddToCart?: () => void;
  disabled?: boolean;
  isAdding?: boolean;
}

const MobileCTA = ({ price, comparePrice, savings = 0, onBuyNow, disabled, isAdding }: MobileCTAProps) => {
  const { isCheckoutOpen } = useCart();
  
  const hasDiscount = comparePrice && comparePrice > price;

  if (isCheckoutOpen) return null;

  // Two short lines on the left (price + old price, then savings), one clear button on the right.
  // Nothing here may wrap into a third line: the bar's height follows its content.
  const cta = (
    <div data-product-sticky-bar className="product-sticky-bar fixed left-0 right-0 bottom-0 z-40 border-t border-border bg-background px-3 md:hidden">
      <div className="flex items-center gap-3 py-2.5">
        <div className="min-w-0 flex-1 font-bangla leading-tight">
          <div className="flex items-baseline gap-1.5 whitespace-nowrap">
            <span className="text-[22px] font-extrabold text-primary">{bnTaka(price)}</span>
            {hasDiscount && <span className="text-[13px] text-muted-foreground line-through">{bnTaka(comparePrice!)}</span>}
          </div>
          {savings > 0 && (
            <p className="mt-0.5 whitespace-nowrap text-[13px] font-semibold text-emerald-700 dark:text-emerald-400">{bnTaka(savings)} সাশ্রয়</p>
          )}
        </div>

        <Button
          className="h-12 shrink-0 rounded-lg px-5 font-bangla text-base font-bold"
          onClick={() => { trackOrderButton('sticky_bar'); onBuyNow(); }}
          data-order-source="sticky_bar"
          disabled={disabled || isAdding}
        >
          {isAdding ? <Loader2 className="h-4 w-4 animate-spin" /> : 'এখনই অর্ডার করুন'}
        </Button>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(cta, document.body);
};

export default MobileCTA;
