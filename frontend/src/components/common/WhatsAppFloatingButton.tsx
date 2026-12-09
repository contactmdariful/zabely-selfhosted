import { MessageCircle } from 'lucide-react';
import { useFooterSettings } from '@/hooks/useFooterSettings';
import { useCart } from '@/contexts/CartContext';
import { useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';

/** Product page on a phone: the first screen belongs to the photo, price and order bar; chat appears after scrolling. */
function useScrolledPastFirstScreen(active: boolean) {
  const [past, setPast] = useState(false);
  useEffect(() => {
    if (!active) return;
    const on = () => setPast(window.scrollY > window.innerHeight * 0.8);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, [active]);
  return past;
}

const WhatsAppFloatingButton = () => {
  const { data: settings } = useFooterSettings();
  const { isCheckoutOpen } = useCart();
  const { pathname } = useLocation();
  const onProductPhone = pathname.startsWith('/product/') && typeof window !== 'undefined' && window.innerWidth < 768;
  const past = useScrolledPastFirstScreen(onProductPhone);

  if (onProductPhone && !past) return null;
  if (!settings?.whatsapp_number || isCheckoutOpen || pathname === '/checkout') return null;

  const phone = settings.whatsapp_number.replace(/[^0-9]/g, '');
  const message = settings.whatsapp_message || 'Hi, I need help!';
  const href = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;

  return (
    <a
      href={href}
      rel="noopener"
      aria-label="Chat on WhatsApp"
      data-floating
      className="fixed z-40 bottom-20 right-4 md:bottom-6 md:right-6 flex items-center justify-center w-12 h-12 rounded-full shadow-md md:w-14 md:h-14"
      style={{ backgroundColor: '#25D366' }}
    >
      <MessageCircle className="h-6 w-6 text-white relative z-10" fill="white" strokeWidth={0} />
    </a>
  );
};

export default WhatsAppFloatingButton;
