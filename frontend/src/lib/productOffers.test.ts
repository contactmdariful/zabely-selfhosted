import { describe, expect, it } from 'vitest';
import { productOffers } from './productOffers';

describe('product offers', () => {
  it('calculates the shown product discount and savings from its real prices', () => {
    expect(productOffers(2999, 4000, true)).toEqual({ discountPercent: 25, savings: 1001, freeShipping: true, limitedOffer: true });
  });
  it('only advertises free delivery for a free-shipping product', () => {
    expect(productOffers(2999, 4000, false).freeShipping).toBe(false);
    expect(productOffers(2999, 4000, true).freeShipping).toBe(true);
  });
  it('does not advertise a discount or limited offer without a reduced price', () => {
    expect(productOffers(4000, 4000, false)).toEqual({ discountPercent: 0, savings: 0, freeShipping: false, limitedOffer: false });
    expect(productOffers(4000, null, false).limitedOffer).toBe(false);
  });
});