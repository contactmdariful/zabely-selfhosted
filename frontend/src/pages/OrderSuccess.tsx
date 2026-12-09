import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate, useLocation } from 'react-router-dom';
import { readCheckoutSuccess } from '@/lib/checkoutSuccessCache';
import { supabase } from '@/integrations/supabase/client';
import Layout from '@/components/layout/Layout';
import OrderSuccessView from '@/components/checkout/OrderSuccessView';
import SEOHead from '@/components/common/SEOHead';

interface OrderData {
  orderNumber: string;
  orderId?: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  items: Array<{ productId?: string; productName: string; size: string; quantity: number; price: number }>;
  subtotal: number;
  shippingCost: number;
  total: number;
  shippingZone: 'inside_dhaka' | 'outside_dhaka';
}

const OrderSuccess = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const orderNumber = searchParams.get('order');
  const accessKey = searchParams.get('k');
  const [orderData, setOrderData] = useState<OrderData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!orderNumber) {
      navigate('/', { replace: true });
      return;
    }

    // Try to load from sessionStorage first (set during checkout)
    const cached = readCheckoutSuccess<OrderData>(orderNumber);
    const passed = location.state?.orderSuccess as OrderData | undefined;
    const available = cached || (passed?.orderNumber === orderNumber ? passed : null);
    if (available) {
      setOrderData(available);
      setLoading(false);
      return;
    }

    // Fallback: fetch from database (for direct URL access / refresh)
    const fetchOrder = async () => {
      if (!accessKey) { setLoading(false); return; }
      try {
        const { data: lookup } = await (supabase as any).rpc('public_order_lookup_secure', {
          _order_number: orderNumber, _access_key: accessKey,
        });
        const order = lookup?.order;

        if (order) {
          setOrderData({
            orderNumber: order.order_number,
            orderId: order.id,
            customerName: order.customer_name,
            customerPhone: order.customer_phone,
            customerAddress: order.customer_address,
            items: (lookup.items || []).map((item: any) => ({
              productId: item.product_id || undefined,
              productName: item.product_name,
              size: item.size || '',
              quantity: item.quantity,
              price: item.product_price,
            })),
            subtotal: order.subtotal,
            shippingCost: order.shipping_cost,
            total: order.total,
            shippingZone: order.shipping_zone as 'inside_dhaka' | 'outside_dhaka',
          });
        }
      } catch {}
      setLoading(false);
    };

    fetchOrder();
  }, [orderNumber, accessKey, navigate, location.state]);

  if (loading) {
    return (
      <Layout>
      <SEOHead title="Order Confirmed - Zabely.com" canonicalPath="/order-success" noindex />
        <div className="flex min-h-[60vh] items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      </Layout>
    );
  }

  if (!orderData) {
    return (
      <Layout>
        <div className="flex min-h-[60vh] items-center justify-center text-muted-foreground">
          We could not find that order.
        </div>
      </Layout>
    );
  }

  return (
    <Layout hideMobileNav>
      <OrderSuccessView
        orderNumber={orderData.orderNumber}
        orderId={orderData.orderId}
        customerName={orderData.customerName}
        customerPhone={orderData.customerPhone}
        customerAddress={orderData.customerAddress}
        items={orderData.items}
        subtotal={orderData.subtotal}
        shippingCost={orderData.shippingCost}
        total={orderData.total}
        shippingZone={orderData.shippingZone}
      />
    </Layout>
  );
};

export default OrderSuccess;
