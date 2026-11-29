export interface OrderProductPreview {
  id: string;
  product_id: string | null;
  product_name: string;
  size: string | null;
  color: string | null;
  quantity: number;
  image_url: string | null;
}

export function recoveryProducts(notes?: string | null): OrderProductPreview[] {
  try {
    const cart = JSON.parse(notes ?? '{}').cart_data;
    if (!Array.isArray(cart)) return [];
    return cart.filter(item => item && typeof item === 'object').map((item, index) => ({
      id: `abandoned-${index}`,
      product_id: item.productId ?? item.product_id ?? null,
      product_name: item.productName ?? item.product_name ?? 'Unavailable product',
      size: item.size ?? null,
      color: item.color ?? item.colorName ?? null,
      quantity: Number(item.quantity) || 0,
      image_url: item.image ?? item.image_url ?? null,
    }));
  } catch { return []; }
}

export function productsForOrder(
  order: { id: string; status: string; notes?: string | null },
  saved: Map<string, OrderProductPreview[]>,
): OrderProductPreview[] {
  const items = saved.get(order.id) ?? [];
  return items.length || order.status !== 'abandoned' ? items : recoveryProducts(order.notes);
}