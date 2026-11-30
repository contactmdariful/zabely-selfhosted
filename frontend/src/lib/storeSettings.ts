import { useSiteSetting } from '@/hooks/useSiteSettingsAll';

/** Microsoft Clarity (Admin → Marketing → Microsoft Clarity). */
export interface ClarityConfig {
  enabled: boolean;
  project_id: string;
}
export const CLARITY_DEFAULTS: ClarityConfig = { enabled: false, project_id: '' };
export const isClarityId = (id: string) => /^[a-z0-9]{6,20}$/i.test(id.trim());

/**
 * What a buyer is promised on every product page (Admin → Settings → Delivery & Guarantee).
 * Only true statements belong here; empty text hides that line on the page.
 */
export interface PurchaseInfo {
  cash_on_delivery: boolean;
  check_before_pay: boolean;
  delivery_days_dhaka: string;
  delivery_days_outside: string;
  return_policy: string;
}
export const PURCHASE_INFO_DEFAULTS: PurchaseInfo = {
  cash_on_delivery: true,
  check_before_pay: true,
  delivery_days_dhaka: '১–২ দিন',
  delivery_days_outside: '২–৩ দিন',
  return_policy: 'ভাঙা, ত্রুটিপূর্ণ বা ভুল পণ্য পেলে ডেলিভারির সময়ই ফেরত দিতে পারবেন। ব্যবহারের ১ মাসের মধ্যে জোড়া বা ঝালাই ছুটে গেলে বদলে দেওয়া হবে।',
};

export const useClarityConfig = () =>
  useSiteSetting<ClarityConfig>('clarity_config', CLARITY_DEFAULTS, (raw) => ({ ...CLARITY_DEFAULTS, ...(raw as Partial<ClarityConfig>) }));

export const usePurchaseInfo = () =>
  useSiteSetting<PurchaseInfo>('purchase_info', PURCHASE_INFO_DEFAULTS, (raw) => ({ ...PURCHASE_INFO_DEFAULTS, ...(raw as Partial<PurchaseInfo>) }));
