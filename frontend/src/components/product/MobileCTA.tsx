import { useEffect, useState, type RefObject } from 'react';
import { Button } from '@/components/ui/button';
import { useCart } from '@/contexts/CartContext';
import { Loader2, ShoppingCart } from 'lucide-react';
import { createPortal } from 'react-dom';
import { bnTaka } from '@/lib/bnNumber';
import { trackOrderButton } from '@/lib/clarityEvents';
import { getOptimizedImageUrl } from '@/lib/imageUtils';

interface MobileCTAProps {
  price: number;
  comparePrice?: number | null;
  savings?: number;
  freeShipping?: boolean;
  onBuyNow: () => void;
  onAddToCart?: () => void;
  disabled?: boolean;
  isAdding?: boolean;
  /** The page's main order button: the bar shows only once it has scrolled out of view above. */
  watchRef?: RefObject<HTMLElement>;
  name?: string;
  imageUrl?: string;
}

/** Shown once the main order button has scrolled away above the screen (owner, Dec 2026). */
function useScrolledPast(ref?: RefObject<HTMLElement>) {
  const [past, setPast] = useState(!ref);
  useEffect(() => {
    const el = ref?.current;
    if (!el || typeof IntersectionObserver === 'undefined') { setPast(true); return; }
    const io = new IntersectionObserver(([e]) => {
      setPast(!e.isIntersecting && e.boundingClientRect.bottom < 0);
    });
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
  return past;
}

const MobileCTA = ({ price, comparePrice, onBuyNow, onAddToCart, disabled, isAdding, watchRef, name, imageUrl }: MobileCTAProps) => {
  const { isCheckoutOpen } = useCart();
  const past = useScrolledPast(watchRef);
  const hasDiscount = comparePrice && comparePrice > price;

  if (isCheckoutOpen || typeof document === 'undefined') return null;

  const cta = (
    <div data-product-sticky-bar data-visible={past ? 'true' : 'false'} aria-hidden={!past}
      className={`product-sticky-bar fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] backdrop-blur transition-transform duration-300 ${past ? 'translate-y-0' : 'pointer-events-none translate-y-full'}`}>
      <div className="container mx-auto flex items-center gap-3 px-3 py-2.5 md:px-4">
        {imageUrl && (
          <img src={getOptimizedImageUrl(imageUrl, 120)} alt="" width={44} height={44} loading="lazy" decoding="async"
            className="h-11 w-11 shrink-0 rounded-md border border-border object-cover" />
        )}
        <div className="min-w-0 flex-1 leading-tight">
          {name && <p className="hidden truncate font-bangla text-sm font-semibold text-foreground md:block">{name}</p>}
          <div className="flex items-baseline gap-1.5 whitespace-nowrap">
            <span className="text-xl font-bold text-primary">{bnTaka(price)}</span>
            {hasDiscount && <span className="text-[13px] text-muted-foreground line-through">{bnTaka(comparePrice!)}</span>}
          </div>
        </div>

        {onAddToCart && (
          <Button variant="outline" tabIndex={past ? 0 : -1}
            className="hidden h-12 shrink-0 rounded-lg border-2 border-primary px-5 font-bangla text-[15px] font-semibold text-primary hover:bg-primary/5 hover:text-primary md:inline-flex"
            onClick={onAddToCart} disabled={disabled || isAdding}>
            <ShoppingCart className="mr-2 h-4 w-4" />কার্টে যোগ করুন
          </Button>
        )}
        <Button tabIndex={past ? 0 : -1}
          className="h-12 shrink-0 rounded-lg px-5 font-bangla text-base font-bold md:px-8"
          onClick={() => { trackOrderButton('sticky_bar'); onBuyNow(); }}
          data-order-source="sticky_bar"
          disabled={disabled || isAdding}
        >
          {isAdding ? <Loader2 className="h-4 w-4 animate-spin" /> : 'এখনই অর্ডার করুন'}
        </Button>
      </div>
    </div>
  );

  return createPortal(cta, document.body);
};

export default MobileCTA;
