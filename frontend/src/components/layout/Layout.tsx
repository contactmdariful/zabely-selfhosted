import { ReactNode, Suspense } from 'react';
import Header from './Header';
import Footer from './Footer';
import IdleMount from '@/components/common/IdleMount';
import { lazyWithRetry } from '@/lib/lazyWithRetry';

// Non-critical UI — lazy chunk + idle-mounted so they don't block first paint.
const MobileBottomNav = lazyWithRetry(() => import('./MobileBottomNav'));
const WhatsAppFloatingButton = lazyWithRetry(() => import('@/components/common/WhatsAppFloatingButton'));
const ScrollToTopButton = lazyWithRetry(() => import('@/components/common/ScrollToTopButton'));
const CheckoutModal = lazyWithRetry(() => import('@/components/checkout/CheckoutModal'));

interface LayoutProps {
  children: ReactNode;
  hideMobileNav?: boolean;
}

const Layout = ({ children, hideMobileNav = false }: LayoutProps) => {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      {/* No custom pull-to-refresh: the phone browser's own pull-down reload works (owner, Dec 2026). */}
      <main className={`flex-1 lg:pb-0 ${hideMobileNav ? 'pb-0' : 'pb-28'}`}>
          {children}
        </main>
      <Footer />
      <IdleMount>
        <Suspense fallback={null}>
          {!hideMobileNav && <MobileBottomNav />}
          <WhatsAppFloatingButton />
          <ScrollToTopButton />
          <CheckoutModal />
        </Suspense>
      </IdleMount>
    </div>
  );
};

export default Layout;

