import { ReactNode, useCallback, Suspense } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import Header from './Header';
import Footer from './Footer';
import PullToRefresh from '@/components/common/PullToRefresh';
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
  const queryClient = useQueryClient();

  const handleRefresh = useCallback(async () => {
    await queryClient.invalidateQueries();
    await new Promise(resolve => setTimeout(resolve, 500));
  }, [queryClient]);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <PullToRefresh onRefresh={handleRefresh}>
        <main className={`flex-1 lg:pb-0 ${hideMobileNav ? 'pb-0' : 'pb-28'}`}>
          {children}
        </main>
        <Footer />
      </PullToRefresh>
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

