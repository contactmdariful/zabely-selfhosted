import { Link, useLocation } from 'react-router-dom';
import { Home, ShoppingBag, ShoppingCart, MapPin, User } from 'lucide-react';
import { useCart } from '@/contexts/CartContext';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';

const MobileBottomNav = () => {
  const location = useLocation();
  const { getItemCount } = useCart();
  const { user, isAdmin, isStaff } = useAuth();

  const cartCount = getItemCount();
  const isCustomerLoggedIn = !!user && !isAdmin && !isStaff;

  const isActive = (href: string) => {
    if (href === '/') return location.pathname === '/';
    return location.pathname.startsWith(href);
  };

  const accountUrl = isCustomerLoggedIn ? '/my-orders' : '/customer/login';
  const accountLabel = isCustomerLoggedIn ? 'Account' : 'Login';

  const items = [
    { icon: Home, label: 'Home', url: '/' },
    { icon: ShoppingBag, label: 'Shop', url: '/shop' },
    { icon: ShoppingCart, label: 'Cart', url: '/cart', badge: cartCount },
    { icon: MapPin, label: 'Track', url: '/track-order' },
    { icon: User, label: accountLabel, url: accountUrl },
  ];

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-50 lg:hidden bg-background border-t border-border"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div className="flex items-stretch justify-around h-14">
        {items.map((item) => {
          const active = isActive(item.url);
          return (
            <Link
              key={item.url}
              to={item.url}
              className={cn(
                "flex flex-col items-center justify-center flex-1 relative transition-colors",
                active
                  ? "text-primary"
                  : "text-muted-foreground active:text-foreground"
              )}
            >
              {/* Active top bar indicator */}
              {active && (
                <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-[2.5px] rounded-b-full bg-primary" />
              )}

              <div className="relative">
                <item.icon
                  className={cn(
                    "h-[22px] w-[22px] transition-all",
                    active ? "stroke-[2.5]" : "stroke-[1.8]"
                  )}
                />
                {item.badge != null && item.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 bg-primary text-primary-foreground text-[9px] font-bold min-w-[16px] h-[16px] flex items-center justify-center rounded-full px-1 ring-2 ring-background">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </div>

              <span
                className={cn(
                  "text-[11px] mt-0.5 leading-none",
                  active ? "font-semibold" : "font-medium opacity-70"
                )}
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
};

export default MobileBottomNav;
