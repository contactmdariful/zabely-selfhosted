import { Clock3, Truck, Zap } from 'lucide-react';
import { bnNumber } from '@/lib/bnNumber';
import { trackOrderButton } from '@/lib/clarityEvents';

interface ProductOfferBadgesProps {
  discountPercent: number;
  freeShipping: boolean;
  limitedOffer: boolean;
  compact?: boolean;
  placement?: 'overlay' | 'inline';
  /** Product page: each badge is a button that opens the order form. */
  onClick?: () => void;
}

export default function ProductOfferBadges({ discountPercent, freeShipping, limitedOffer, compact = false, placement = 'overlay', onClick }: ProductOfferBadgesProps) {
  if (discountPercent <= 0 && !freeShipping) return null;

  if (compact) {
    return (
      <div className="pointer-events-none absolute left-2 top-2 z-10 flex max-w-[calc(100%-3.5rem)] flex-col items-start gap-1 font-bangla">
        {discountPercent > 0 && (
          <span className="gallery-discount-badge inline-flex items-center gap-0.5 rounded-full bg-gallery-discount px-2 py-0.5 text-gallery-badge-foreground">
            <Zap className="h-3 w-3 shrink-0 fill-current" aria-hidden="true" />
            <span className="text-[11px] font-extrabold leading-snug sm:text-xs">{discountPercent}% ছাড়</span>
          </span>
        )}
        {freeShipping && (
          <span className="gallery-shipping-badge inline-flex items-center gap-0.5 rounded-full bg-gallery-shipping px-2 py-0.5 text-gallery-badge-foreground">
            <Truck className="gallery-shipping-icon h-3 w-3 shrink-0" aria-hidden="true" />
            <span className="text-[11px] font-bold leading-snug sm:text-xs">ফ্রি ডেলিভারি</span>
          </span>
        )}
        {limitedOffer && (
          <span className="gallery-limited-badge inline-flex items-center gap-0.5 rounded-full border border-primary bg-gallery-limited px-2 py-0.5 text-[11px] font-bold leading-snug text-gallery-discount sm:text-xs">
            <Clock3 className="gallery-clock-icon h-3 w-3 shrink-0" aria-hidden="true" />
            লিমিটেড অফার
          </span>
        )}
      </div>
    );
  }

  if (onClick) {
    // Product page overlay: tappable (each target at least 44 px tall), opens the order form.
    const tap = (e: React.MouseEvent) => { e.stopPropagation(); trackOrderButton('badge'); onClick(); };
    const pill = 'inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-sm font-bold leading-snug shadow-sm';
    return (
      <div className="absolute left-1.5 top-1.5 z-10 flex max-w-[calc(100%-4rem)] flex-wrap items-start font-bangla md:left-2.5 md:top-2.5">
        {discountPercent > 0 && (
          <button type="button" onClick={tap} aria-label="অফারে অর্ডার করুন" data-order-source="badge" className="flex min-h-11 items-center px-1 touch-manipulation">
            <span className={`gallery-discount-badge ${pill} bg-gallery-discount text-gallery-badge-foreground`}>
              <Zap className="h-4 w-4 shrink-0 fill-current" aria-hidden="true" />
              <span className="font-extrabold">{bnNumber(discountPercent)}% ছাড়</span>
            </span>
          </button>
        )}
        {freeShipping && (
          <button type="button" onClick={tap} aria-label="অফারে অর্ডার করুন" data-order-source="badge" className="flex min-h-11 items-center px-1 touch-manipulation">
            <span className={`gallery-shipping-badge ${pill} bg-gallery-shipping text-gallery-badge-foreground`}>
              <Truck className="gallery-shipping-icon h-4 w-4 shrink-0" aria-hidden="true" />
              ফ্রি ডেলিভারি
            </span>
          </button>
        )}
        {limitedOffer && (
          <button type="button" onClick={tap} aria-label="অফারে অর্ডার করুন" data-order-source="badge" className="flex min-h-11 items-center px-1 touch-manipulation">
            <span className={`gallery-limited-badge ${pill} border border-primary bg-gallery-limited text-gallery-discount`}>
              <Clock3 className="gallery-clock-icon h-4 w-4 shrink-0" aria-hidden="true" />
              লিমিটেড অফার
            </span>
          </button>
        )}
      </div>
    );
  }

  const inline = placement === 'inline';
  const badgePad = inline ? 'px-2 py-1' : 'px-2.5 py-1.5';
  const badgeText = inline ? 'text-xs md:text-sm' : 'text-sm md:text-base';
  const badgeIcon = inline ? 'h-3.5 w-3.5' : 'h-4 w-4';

  return (
    <div className={inline
      ? 'pointer-events-none flex w-full flex-nowrap items-center gap-1.5 font-bangla'
      : 'pointer-events-none absolute left-3 top-3 z-10 flex max-w-[calc(100%-4.5rem)] flex-wrap items-start gap-1.5 font-bangla md:left-4 md:top-4'}>
      {discountPercent > 0 && (
        <span className={`gallery-discount-badge inline-flex shrink-0 items-center gap-1 rounded-full bg-gallery-discount ${badgePad} text-gallery-badge-foreground`}>
          <Zap className={`${badgeIcon} shrink-0 fill-current`} aria-hidden="true" />
          <span className={`${badgeText} font-extrabold leading-snug`}>{discountPercent}% ছাড়</span>
        </span>
      )}
      {freeShipping && (
        <span className={`gallery-shipping-badge inline-flex shrink-0 items-center gap-1 rounded-full bg-gallery-shipping ${badgePad} text-gallery-badge-foreground`}>
          <Truck className={`gallery-shipping-icon ${badgeIcon} shrink-0`} aria-hidden="true" />
          <span className={`${badgeText} font-bold leading-snug`}>ফ্রি ডেলিভারি</span>
        </span>
      )}
      {limitedOffer && (
        <span className={`gallery-limited-badge inline-flex shrink-0 items-center gap-1 rounded-full border border-primary bg-gallery-limited ${badgePad} text-gallery-discount ${inline ? '' : 'basis-full'}`}>
          <Clock3 className={`gallery-clock-icon ${badgeIcon} shrink-0`} aria-hidden="true" />
          <span className={`${badgeText} font-bold leading-snug`}>লিমিটেড অফার</span>
        </span>
      )}
    </div>
  );
}
