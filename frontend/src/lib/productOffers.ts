export function productOffers(price: number, comparePrice: number | null | undefined, freeShipping: boolean | null | undefined) {
  const discounted = price >= 0 && typeof comparePrice === 'number' && comparePrice > price;
  return {
    discountPercent: discounted ? Math.round(((comparePrice - price) / comparePrice) * 100) : 0,
    savings: discounted ? comparePrice - price : 0,
    freeShipping: freeShipping === true,
    limitedOffer: discounted,
  };
}