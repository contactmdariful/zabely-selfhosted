import { useMemo, useState } from 'react';
import { Minus, Plus, ShieldCheck, Truck, Banknote } from 'lucide-react';
import { toast } from 'sonner';
import { useCart } from '@/contexts/CartContext';
import { useActiveColors } from '@/hooks/useColors';
import { useFreeDelivery } from '@/hooks/useSettings';
import { bnTaka } from '@/lib/bnNumber';
import { productOffers } from '@/lib/productOffers';
import { unitPrice } from '@/lib/quantityTiers';

const MAX_QTY = 10;

/**
 * The order block of every landing page. It adds the product to the cart and opens the same order form as the
 * product page (CheckoutModal, mounted in the page), so free delivery, quantity offers, coupons, fraud checks,
 * tracking and order saving are exactly the same. It never places an order by itself.
 */
export default function LandingCheckout({ product, title, note }: { product: any; title?: string; note?: string }) {
  const { addItem, updateQuantity, items, setCheckoutOpen, singleQuantityMode } = useCart();
  const { data: globalColors = [] } = useActiveColors();
  const freeDelivery = useFreeDelivery(product?.free_shipping);
  const [qty, setQty] = useState(1);
  const [color, setColor] = useState<string | null>(null);

  const variants: any[] = product?.variants ?? [];
  const colors = useMemo(() => {
    const names = [...new Set(variants.flatMap((v) => (v.color ? [v.color.name] : [])))];
    return globalColors.filter((c: any) => names.includes(c.name));
  }, [variants, globalColors]);
  const stockOf = (name: string) => variants.filter((v) => v.color?.name === name).reduce((s, v) => s + v.stock, 0);
  const totalStock = variants.reduce((s, v) => s + v.stock, 0);

  if (!product) return <p className="text-center text-sm opacity-70">অর্ডার করতে একটি প্রোডাক্ট যুক্ত করুন।</p>;

  const tiers = product.quantity_tiers || [];
  const each = unitPrice(product.price, tiers, qty);
  const offers = productOffers(product.price, product.compare_price, freeDelivery, product.offer_ends_at);
  const image = variants.find((v) => v.color?.name === color && v.image_url)?.image_url || product.images?.[0]?.image_url;
  const soldOut = variants.length > 0 && totalStock <= 0;

  const order = () => {
    if (soldOut) return;
    if (colors.length > 0 && !color) { toast.error('একটি রঙ বেছে নিন'); return; }
    const existing = items.find((i) => i.productId === product.id && (i.color || undefined) === (color || undefined));
    if (existing) {
      if (!singleQuantityMode && qty !== existing.quantity) updateQuantity(product.id, existing.size, qty, existing.color);
    } else {
      addItem({
        productId: product.id, productName: product.name_en, price: product.price, comparePrice: product.compare_price,
        color: color || undefined, colorHex: colors.find((c: any) => c.name === color)?.hex_code,
        quantity: singleQuantityMode ? 1 : qty, imageUrl: product.images?.[0]?.image_url, tiers,
      });
    }
    setCheckoutOpen(true);
  };

  return (
    <div id="order" className="mx-auto max-w-xl scroll-mt-20 rounded-[var(--lp-radius)] border border-[color:var(--lp-line)] bg-[color:var(--lp-surface)] p-5 shadow-lg sm:p-7">
      {title && <h2 className="mb-1 text-center text-2xl font-extrabold">{title}</h2>}
      <div className="mt-3 flex items-center gap-4">
        {image && <img src={image} alt={product.name_en} width={96} height={96} className="h-24 w-24 shrink-0 rounded-xl object-cover" />}
        <div className="min-w-0">
          <p className="line-clamp-2 text-lg font-bold leading-snug">{product.name_en}</p>
          <p className="mt-1 flex flex-wrap items-baseline gap-2">
            <span className="text-2xl font-extrabold text-[color:var(--lp-accent)]">{bnTaka(each)}</span>
            {offers.savings > 0 && <span className="text-sm line-through opacity-60">{bnTaka(product.compare_price)}</span>}
            {offers.discountPercent > 0 && <span className="rounded-full bg-[color:var(--lp-accent)] px-2 py-0.5 text-xs font-bold text-[color:var(--lp-accent-text)]">{offers.discountPercent}% ছাড়</span>}
          </p>
        </div>
      </div>

      {tiers.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {tiers.map((t: any) => (
            <button key={t.qty} type="button" onClick={() => setQty(Math.min(MAX_QTY, t.qty))}
              className="rounded-full border border-[color:var(--lp-accent)] px-3 py-1 text-sm font-semibold text-[color:var(--lp-accent)]">
              {t.qty}টি নিলে প্রতিটি {bnTaka(t.price)}
            </button>
          ))}
        </div>
      )}

      {colors.length > 0 && (
        <div className="mt-4">
          <p className="mb-2 text-sm font-semibold">রঙ বেছে নিন</p>
          <div className="flex flex-wrap gap-2">
            {colors.map((c: any) => {
              const out = stockOf(c.name) <= 0;
              return (
                <button key={c.id} type="button" disabled={out} onClick={() => setColor(c.name)} aria-pressed={color === c.name}
                  className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm disabled:opacity-40 ${color === c.name ? 'border-[color:var(--lp-accent)] ring-2 ring-[color:var(--lp-accent)]' : 'border-[color:var(--lp-line)]'}`}>
                  <span className="h-4 w-4 rounded-full border" style={{ background: c.hex_code }} />{c.name}{out && ' (শেষ)'}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {!singleQuantityMode && (
        <div className="mt-4 flex items-center justify-between">
          <span className="text-sm font-semibold">পরিমাণ</span>
          <div className="flex items-center gap-3">
            <button type="button" aria-label="কমান" onClick={() => setQty((q) => Math.max(1, q - 1))} className="flex h-10 w-10 items-center justify-center rounded-full border border-[color:var(--lp-line)]"><Minus className="h-4 w-4" /></button>
            <span className="w-6 text-center text-lg font-bold">{qty}</span>
            <button type="button" aria-label="বাড়ান" onClick={() => setQty((q) => Math.min(MAX_QTY, q + 1))} className="flex h-10 w-10 items-center justify-center rounded-full border border-[color:var(--lp-line)]"><Plus className="h-4 w-4" /></button>
          </div>
        </div>
      )}

      <button type="button" onClick={order} disabled={soldOut}
        className="mt-5 w-full rounded-[var(--lp-radius)] bg-[color:var(--lp-accent)] px-6 py-4 text-lg font-extrabold text-[color:var(--lp-accent-text)] shadow-md transition active:scale-[.98] disabled:opacity-50">
        {soldOut ? 'স্টক শেষ' : `অর্ডার করুন · ${bnTaka(each * qty)}`}
      </button>

      <ul className="mt-4 grid gap-2 text-sm">
        {freeDelivery || product.free_shipping ? (
          <li className="flex items-center gap-2"><Truck className="h-4 w-4 text-[color:var(--lp-accent)]" />ফ্রি ডেলিভারি, সারা বাংলাদেশে</li>
        ) : (
          <li className="flex items-center gap-2"><Truck className="h-4 w-4 text-[color:var(--lp-accent)]" />সারা বাংলাদেশে ডেলিভারি</li>
        )}
        <li className="flex items-center gap-2"><Banknote className="h-4 w-4 text-[color:var(--lp-accent)]" />{note || 'ক্যাশ অন ডেলিভারি, পণ্য হাতে পেয়ে টাকা দিন'}</li>
        <li className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-[color:var(--lp-accent)]" />পছন্দ না হলে রিটার্ন পলিসি অনুযায়ী ফেরত</li>
      </ul>
    </div>
  );
}
