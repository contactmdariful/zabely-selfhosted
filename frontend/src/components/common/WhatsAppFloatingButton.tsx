import { MessageCircle } from 'lucide-react';
import { useFooterSettings } from '@/hooks/useFooterSettings';
import { useCart } from '@/contexts/CartContext';
import { useLocation } from 'react-router-dom';

const WhatsAppFloatingButton = () => {
  const { data: settings } = useFooterSettings();
  const { isCheckoutOpen } = useCart();
  const { pathname } = useLocation();

  if (!settings?.whatsapp_number || isCheckoutOpen || pathname === '/checkout') return null;

  const phone = settings.whatsapp_number.replace(/[^0-9]/g, '');
  const message = settings.whatsapp_message || 'Hi, I need help!';
  const href = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat on WhatsApp"
      data-floating
      className="fixed z-40 bottom-20 right-4 md:bottom-6 md:right-6 flex items-center justify-center w-14 h-14 rounded-full shadow-lg hover:scale-110 transition-transform duration-200"
      style={{ backgroundColor: '#25D366' }}
    >
      <span className="absolute inset-0 rounded-full animate-ping opacity-20" style={{ backgroundColor: '#25D366', animationDuration: '3s' }} />
      <MessageCircle className="h-6 w-6 text-white relative z-10" fill="white" strokeWidth={0} />
    </a>
  );
};

export default WhatsAppFloatingButton;
