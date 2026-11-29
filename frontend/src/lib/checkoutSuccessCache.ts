/** Optional browser cache must never turn a saved order into a checkout failure. */
export const cacheCheckoutSuccess = (orderNumber: string, data: unknown): void => {
  try { sessionStorage.setItem(`order_success_${orderNumber}`, JSON.stringify(data)); } catch {}
};

export const readCheckoutSuccess = <T>(orderNumber: string): T | null => {
  try {
    const key = `order_success_${orderNumber}`;
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const data = JSON.parse(raw) as T;
    sessionStorage.removeItem(key);
    return data;
  } catch { return null; }
};