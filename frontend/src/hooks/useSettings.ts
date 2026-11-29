import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Banner, SiteSettings, ShippingRates, SiteInfo } from '@/types/database';
import {
  useSiteSetting,
  useInvalidateSiteSettings,
  SITE_SETTINGS_QUERY_KEY,
} from './useSiteSettingsAll';
import { viaBoot } from '@/lib/storefrontBoot';

// Config-style data changes rarely; keep it warm across route changes to
// cut repeated network requests. `RouteChangeRefresh` still invalidates on
// navigation, but a positive staleTime prevents a hard refetch when the
// cached value is fresh.
const CONFIG_STALE_MS = 5 * 60_000;
const CONFIG_GC_MS = 30 * 60_000;

// Banners live in their own table (not site_settings), so this stays as its
// own query. It's already prerender-bootstrapped via __HOMEPAGE_BOOTSTRAP__.
export const useBanners = () => {
  return useQuery({
    queryKey: ['banners'],
    queryFn: () => viaBoot('banners', async () => {
      const { data, error } = await supabase
        .from('banners')
        .select('id, title_en, subtitle_en, image_url, link_url, sort_order, is_active, created_at, updated_at')
        .eq('is_active', true)
        .order('sort_order', { ascending: true });

      if (error) throw error;
      return data as Banner[];
    }),
    staleTime: CONFIG_STALE_MS,
    gcTime: CONFIG_GC_MS,
    refetchOnWindowFocus: false,
  });
};

// All hooks below now share the single `site-settings-all` query. Only ONE
// SELECT from site_settings ever runs per session.
export const useShippingRates = () =>
  useSiteSetting<ShippingRates>(
    'shipping_rates',
    { inside_dhaka: 60, outside_dhaka: 120 } as ShippingRates,
    (raw) => raw as ShippingRates,
  );

export const useSiteInfo = () =>
  useSiteSetting<SiteInfo>(
    'site_info',
    {
      name_en: 'Zabely.com',
      name_bn: 'জাবেলি',
      phone: '',
      email: '',
      address: '',
    } as SiteInfo,
    (raw) => raw as SiteInfo,
  );

export interface AdvancePaymentConfig {
  is_enabled: boolean;
  threshold_percentage: number;
  payment_type: 'shipping' | 'full';
}

export const useAdvancePaymentConfig = () =>
  useSiteSetting<AdvancePaymentConfig>(
    'advance_payment_config',
    {
      is_enabled: false,
      threshold_percentage: 60,
      payment_type: 'shipping',
    },
    (raw) => raw as AdvancePaymentConfig,
    { staleTime: 0 }, // legacy hook always fetched latest threshold
  );

export interface PaymentGatewayConfig {
  is_enabled: boolean;
  is_sandbox: boolean;
  uddoktapay_api_key: string;
  uddoktapay_api_url: string;
}

export const usePaymentGatewayConfig = () =>
  useSiteSetting<PaymentGatewayConfig>(
    'payment_gateway_public',
    {
      is_enabled: false,
      is_sandbox: true,
      uddoktapay_api_key: '',
      uddoktapay_api_url: 'https://sandbox.uddoktapay.com/api',
    },
    (raw) => raw as PaymentGatewayConfig,
  );

export interface OrderLimitConfig {
  is_enabled: boolean;
  time_window_hours: number;
  max_orders: number;
}

export const useOrderLimitConfig = () =>
  useSiteSetting<OrderLimitConfig>(
    'order_limit_config',
    {
      is_enabled: true,
      time_window_hours: 24,
      max_orders: 1,
    },
    (raw) => raw as OrderLimitConfig,
  );

// Re-exports so existing imports of `useInvalidateSiteSettings` / the query
// key from this module keep working after the refactor.
export { useInvalidateSiteSettings, SITE_SETTINGS_QUERY_KEY };
