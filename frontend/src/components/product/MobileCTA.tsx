import { Button } from '@/components/ui/button';
import { useCart } from '@/contexts/CartContext';
import { Loader2, ShoppingCart, Truck } from 'lucide-react';
import { createPortal } from 'react-dom';
import { bnTaka } from '@/lib/bnNumber';
import { trackOrderButton } from '@/lib/clarityEvents';

interface MobileCTAProps {
  price: number;
  comparePrice?: number | null;
  savings?: number;
  freeShipping?: boolean;
  onBuyNow: () => void;
  onAddToCart: () => void;
  disabled?: boolean;
  isAdding?: boolean;
}

const MobileCTA = ({ price, comparePrice, savings = 0, freeShipping, onBuyNow, onAddToCart, disabled, isAdding }: MobileCTAProps) => {
  const { isCheckoutOpen } = useCart();
  
  const hasDiscount = comparePrice && comparePrice > price;

  if (isCheckoutOpen) return null;

  const cta = (
    <div data-product-sticky-bar className="product-sticky-bar fixed left-0 right-0 bottom-0 z-40 bg-background/95 backdrop-blur-xl border-t border-border shadow-card-rest px-3 md:hidden">
      <div className="flex h-[72px] items-center gap-2">
        {/* Price */}
        <div className="flex-1 min-w-0">
          <div className="flex flex-col items-start leading-tight">
            <div className="flex flex-wrap items-baseline gap-x-1.5">
            <span className="text-2xl font-extrabold text-primary">
              {bnTaka(price)}
            </span>
            {hasDiscount && (
              <span className="text-xs text-muted-foreground line-through">
                {bnTaka(comparePrice!)}
              </span>
            )}
            </div>
            {(savings > 0 || freeShipping) && (
              <span className="mt-0.5 flex flex-wrap items-center gap-x-2 font-bangla text-xs font-semibold leading-tight">
                {savings > 0 && <span className="text-emerald-700 dark:text-emerald-400">{bnTaka(savings)} সাশ্রয়</span>}
                {freeShipping && <span className="inline-flex items-center gap-0.5 text-primary"><Truck className="h-3.5 w-3.5" aria-hidden="true" />ফ্রি ডেলিভারি</span>}
              </span>
            )}
          </div>
        </div>

        <Button
          variant="outline"
          size="icon"
          className="h-12 w-11 shrink-0 rounded-lg border-primary text-primary"
          aria-label="কার্টে যোগ করুন"
          title="কার্টে যোগ করুন"
          onClick={onAddToCart}
          disabled={disabled || isAdding}
        >
          <ShoppingCart className="h-5 w-5" aria-hidden="true" />
        </Button>

        {/* Primary mobile action */}
        <Button
          size="sm"
          className="min-w-0 shrink-0 px-4 rounded-lg font-bangla text-base font-bold h-12"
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
