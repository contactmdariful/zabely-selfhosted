import * as z from 'zod';

/**
 * Shared checkout rules for the product-page checkout popup and the /checkout page.
 * Customers often type with a Bangla keyboard, so phone numbers may arrive as
 * Bangla digits (০১৭…) or with spaces/dashes; those are real numbers, not errors.
 */
const BN_DIGITS = '০১২৩৪৫৬৭৮৯';
export const BD_PHONE_REGEX = /^(?:\+?880|0)?1[3-9]\d{8}$/;

export const normalizeCheckoutPhone = (raw: string | null | undefined): string => {
  const ascii = String(raw ?? '').replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d))).trim();
  const digits = ascii.replace(/\D/g, '');
  return ascii.startsWith('+') ? `+${digits}` : digits;
};

export const isValidCheckoutPhone = (raw: string | null | undefined): boolean =>
  BD_PHONE_REGEX.test(normalizeCheckoutPhone(raw));

export const CHECKOUT_MIN_ADDRESS = 10;

export const checkoutSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name'),
  phone: z.string().refine(isValidCheckoutPhone, 'Enter a valid mobile number (e.g. 017XXXXXXXX)'),
  address: z
    .string()
    .trim()
    .min(CHECKOUT_MIN_ADDRESS, 'Enter your full address — area, police station and district'),
  notes: z.string().optional(),
});

export type CheckoutFormData = z.infer<typeof checkoutSchema>;

/**
 * The delivery area is never left empty: an empty area silently blocked
 * orders (customers on free-delivery products skipped it and left). The
 * higher-charge area is the default so an unchanged choice never undercharges.
 */
export const DEFAULT_SHIPPING_ZONE = 'outside_dhaka' as const;
export const resolveShippingZone = <T extends string>(selected: T | null | undefined): T | typeof DEFAULT_SHIPPING_ZONE =>
  selected || DEFAULT_SHIPPING_ZONE;

export type CheckoutField = 'name' | 'phone' | 'address' | 'shipping_zone';
const FIELD_ORDER: CheckoutField[] = ['name', 'phone', 'address', 'shipping_zone'];
const FIELD_LABELS: Record<CheckoutField, string> = {
  name: 'name',
  phone: 'mobile number',
  address: 'address',
  shipping_zone: 'delivery area',
};

/** Invalid fields in on-screen order, so the first one can be focused. */
export const orderedInvalidFields = (
  formErrorKeys: string[],
  shippingZoneMissing: boolean,
): CheckoutField[] =>
  FIELD_ORDER.filter((field) =>
    field === 'shipping_zone' ? shippingZoneMissing : formErrorKeys.includes(field),
  );

export const describeInvalidFields = (fields: CheckoutField[]): string =>
  `Order not submitted — check your ${fields.map((f) => FIELD_LABELS[f]).join(', ')} and press Confirm Order again`;

export type CheckoutFailureKind = 'network' | 'out_of_stock' | 'invalid' | 'server';

export const classifyCheckoutError = (error: unknown): CheckoutFailureKind => {
  const e = error as { errorCode?: string; message?: string; name?: string } | null;
  const message = String(e?.message || '');
  if (e?.errorCode === 'OUT_OF_STOCK' || /stock|unavailable/i.test(message)) return 'out_of_stock';
  if (/invalid/i.test(message)) return 'invalid';
  if (/taking longer|failed to fetch|network|timeout|load failed|FunctionsFetchError|FunctionsRelayError/i.test(`${message} ${e?.name || ''}`)) {
    return 'network';
  }
  return 'server';
};

export const checkoutErrorMessage = (error: unknown): string => {
  if ((error as { uncertain?: boolean } | null)?.uncertain) {
    return 'We could not verify whether your order was saved. Keep this cart and press Confirm Order again to check the same request. Do not start a new order.';
  }
  switch (classifyCheckoutError(error)) {
    case 'out_of_stock':
      return 'This item is out of stock. Reduce the quantity or contact us.';
    case 'invalid':
      return 'Order not submitted — check your name, mobile number and full address, then try again.';
    case 'network':
      return 'Order confirmation is unverified. Keep this cart and press Confirm Order again to check the same request.';
    default:
      return 'The order could not be confirmed. Please try again or contact us.';
  }
};
