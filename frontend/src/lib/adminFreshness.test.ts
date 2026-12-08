import { describe, expect, it } from 'vitest';
import { isBackendWrite } from './adminFreshness';

describe('isBackendWrite', () => {
  it('treats table writes, uploads and changing RPCs as writes', () => {
    expect(isBackendWrite('/rest/v1/products?id=eq.1', 'PATCH')).toBe(true);
    expect(isBackendWrite('https://zabely.com/rest/v1/order_items', 'POST')).toBe(true);
    expect(isBackendWrite('/storage/v1/object/products/a.webp', 'POST')).toBe(true);
    expect(isBackendWrite('/rest/v1/rpc/admin_update_order_item_price', 'POST')).toBe(true);
  });
  it('ignores reads, including read-only RPCs (no refresh loop)', () => {
    expect(isBackendWrite('/rest/v1/products?select=*', 'GET')).toBe(false);
    expect(isBackendWrite('/rest/v1/rpc/admin_finance_report', 'POST')).toBe(false);
    expect(isBackendWrite('/rest/v1/rpc/staff_product_costs', 'POST')).toBe(false);
    expect(isBackendWrite('/functions/v1/fraud-check', 'POST')).toBe(false);
    expect(isBackendWrite('/auth/v1/token?grant_type=refresh_token', 'POST')).toBe(false);
  });
});
