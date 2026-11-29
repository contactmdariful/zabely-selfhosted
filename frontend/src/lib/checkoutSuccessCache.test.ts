import { afterEach, describe, expect, it, vi } from 'vitest';
import { cacheCheckoutSuccess, readCheckoutSuccess } from './checkoutSuccessCache';

describe('optional checkout success cache', () => {
  afterEach(() => { vi.restoreAllMocks(); sessionStorage.clear(); });
  it('does not fail an already saved order when storage writes are blocked', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('QuotaExceededError'); });
    expect(() => cacheCheckoutSuccess('123', { orderNumber: '123' })).not.toThrow();
  });
  it('falls back when storage reads are blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('SecurityError'); });
    expect(readCheckoutSuccess('123')).toBeNull();
  });
  it('reads back the exact order and consumes only its cache', () => {
    const order = { orderNumber: '123', total: 3499, shippingCost: 0 };
    cacheCheckoutSuccess('123', order);
    expect(readCheckoutSuccess('123')).toEqual(order);
    expect(readCheckoutSuccess('123')).toBeNull();
  });
});