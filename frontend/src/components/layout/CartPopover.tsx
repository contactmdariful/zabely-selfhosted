import { lazy, Suspense, useState } from 'react';
import { ShoppingBag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useCart } from '@/contexts/CartContext';

// The cart panel (Radix Popover + floating-ui, ~20 KB) loads on the first tap or hover of the cart
// button, not with every page: the first screen of an ad landing page does not need it.
const loadPanel = () => import('./CartPopoverPanel');
const CartPopoverPanel = lazy(loadPanel);

const CartPopover = () => {
  const { getItemCount } = useCart();
  const [wanted, setWanted] = useState<false | 'warm' | 'open'>(false);
  const itemCount = getItemCount();

  const button = (
    <Button variant="ghost" size="icon" className="relative" aria-label="Cart"
      onPointerEnter={() => { void loadPanel(); if (!wanted) setWanted('warm'); }}
      onClick={() => setWanted('open')}>
      <ShoppingBag className="h-5 w-5" />
      {itemCount > 0 && (
        <span className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-primary text-xs text-primary-foreground flex items-center justify-center font-medium">
          {itemCount > 99 ? '99+' : itemCount}
        </span>
      )}
    </Button>
  );

  if (!wanted) return button;
  return (
    <Suspense fallback={button}>
      <CartPopoverPanel defaultOpen={wanted === 'open'} />
    </Suspense>
  );
};

export default CartPopover;
