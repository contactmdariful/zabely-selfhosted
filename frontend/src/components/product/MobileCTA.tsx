import { Button } from '@/components/ui/button';
import { useLanguage } from '@/contexts/LanguageContext';
import { useCart } from '@/contexts/CartContext';
import { Loader2, ShoppingCart, Truck } from 'lucide-react';
import { createPortal } from 'react-dom';

interface MobileCTAProps {
  price: number;
  comparePrice?: number | null;
  freeShipping?: boolean;
  onBuyNow: () => void;
  onAddToCart: () => void;
  disabled?: boolean;
  isAdding?: boolean;
}

const MobileCTA = ({ price, comparePrice, freeShipping, onBuyNow, onAddToCart, disabled, isAdding }: MobileCTAProps) => {
  const { t } = useLanguage();
  const { isCheckoutOpen } = useCart();
  
  const hasDiscount = comparePrice && comparePrice > price;

  if (isCheckoutOpen) return null;

  const cta = (
    <div data-product-sticky-bar className="product-sticky-bar fixed left-0 right-0 bottom-0 z-40 bg-background/95 backdrop-blur-xl border-t border-border shadow-card-rest px-3 md:hidden">
      <div className="flex h-20 items-center gap-2">
        {/* Price */}
        <div className="flex-1 min-w-0">
          <div className="flex flex-col items-start leading-tight">
            <div className="flex flex-wrap items-baseline gap-x-1.5">
            <span className="text-2xl font-extrabold text-primary">
              {t('common.taka')}{price}
            </span>
            {hasDiscount && (
              <span className="text-xs text-muted-foreground line-through">
                {t('common.taka')}{comparePrice}
              </span>
            )}
            </div>
            {freeShipping && (
              <span className="mt-1 inline-flex items-center gap-1 rounded bg-primary px-1.5 py-1 font-bangla text-sm font-bold leading-tight text-primary-foreground">
                <Truck className="h-4 w-4 shrink-0" aria-hidden="true" />
                ফ্রি ডেলিভারি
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
          className="min-w-0 shrink-0 px-3 rounded-lg font-bangla text-sm font-bold h-12"
          onClick={onBuyNow}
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
