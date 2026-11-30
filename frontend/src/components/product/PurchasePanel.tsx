import { useEffect, useState } from 'react';
import { BadgeCheck, Banknote, Clock, PackageCheck, RotateCcw, ShieldCheck, Truck } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { useShippingRates } from '@/hooks/useSettings';
import { usePurchaseInfo, type PurchaseInfo } from '@/lib/storeSettings';
import { isOfferLive } from '@/lib/productOffers';
import { cn } from '@/lib/utils';

const taka = (n: number) => `৳${Math.round(n).toLocaleString('en-BD')}`;

/** "বাংলা নাম | English name" → main + small subtitle (one name, no repetition). */
export function splitProductName(name: string): { main: string; sub: string | null } {
  const parts = name.split(/\s+\|\s+/).map((p) => p.trim()).filter(Boolean);
  if (parts.length < 2) return { main: name, sub: null };
  return { main: parts[0], sub: parts.slice(1).join(' · ') };
}

function useCountdown(endsAt: string | null | undefined) {
  const [now, setNow] = useState(() => Date.now());
  const live = isOfferLive(endsAt, now);
  useEffect(() => {
    if (!live) return;
    const t = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, [live]);
  if (!live || !endsAt) return null;
  const ms = Date.parse(endsAt) - now;
  const d = Math.floor(ms / 86400_000);
  const h = Math.floor((ms % 86400_000) / 3600_000);
  const m = Math.floor((ms % 3600_000) / 60_000);
  return d > 0 ? `${d} দিন ${h} ঘণ্টা` : h > 0 ? `${h} ঘণ্টা ${m} মিনিট` : `${Math.max(1, m)} মিনিট`;
}

interface OfferBlockProps {
  price: number;
  comparePrice?: number | null;
  discountPercent: number;
  savings: number;
  offerEndsAt?: string | null;
}

/** Price, old price, savings and discount in one place; a countdown only for a real end time. */
export function OfferBlock({ price, comparePrice, discountPercent, savings, offerEndsAt }: OfferBlockProps) {
  const left = useCountdown(offerEndsAt);
  const discounted = !!comparePrice && comparePrice > price;
  return (
    <div className={cn('rounded-xl font-bangla', discounted && 'border border-primary/20 bg-primary/5 p-3 sm:p-4')}>
      <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
        <span className="text-3xl font-extrabold leading-none text-primary sm:text-4xl">{taka(price)}</span>
        {discounted && <span className="pb-0.5 text-lg text-muted-foreground line-through">{taka(comparePrice!)}</span>}
        {discounted && discountPercent > 0 && (
          <span className="mb-0.5 rounded-md bg-destructive px-2 py-0.5 text-sm font-bold text-destructive-foreground">{discountPercent}% ছাড়</span>
        )}
      </div>
      {discounted && (
        <p className="mt-2 text-sm font-semibold text-emerald-700 dark:text-emerald-400">আপনি সাশ্রয় করছেন {taka(savings)}</p>
      )}
      {left && (
        <p className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-amber-100 px-2 py-1 text-sm font-medium text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
          <Clock className="h-4 w-4" />অফার শেষ হবে {left} পর
        </p>
      )}
    </div>
  );
}

function deliveryCharge(freeShipping: boolean, rates?: { inside_dhaka: number; outside_dhaka: number }) {
  if (freeShipping) return 'সারা বাংলাদেশে ফ্রি ডেলিভারি';
  if (!rates) return null;
  return `ডেলিভারি চার্জ: ঢাকায় ${taka(rates.inside_dhaka)}, ঢাকার বাইরে ${taka(rates.outside_dhaka)}`;
}

function deliveryTime(info?: PurchaseInfo) {
  if (!info) return null;
  const parts = [info.delivery_days_dhaka && `ঢাকায় ${info.delivery_days_dhaka}`, info.delivery_days_outside && `ঢাকার বাইরে ${info.delivery_days_outside}`].filter(Boolean);
  return parts.length ? parts.join(', ') : null;
}

/** Short promises under the price: delivery, cash on delivery, check before paying, warranty. */
export function AssuranceList({ freeShipping, warrantyText }: { freeShipping: boolean; warrantyText?: string | null }) {
  const { data: info } = usePurchaseInfo();
  const { data: rates } = useShippingRates();
  const charge = deliveryCharge(freeShipping, rates);
  const time = deliveryTime(info);
  const rows = [
    charge && { icon: Truck, title: charge, sub: time ? `পৌঁছাবে ${time}` : null, strong: freeShipping },
    info?.cash_on_delivery && { icon: Banknote, title: 'ক্যাশ অন ডেলিভারি', sub: 'কোনো অগ্রিম টাকা লাগবে না', strong: false },
    info?.check_before_pay && { icon: PackageCheck, title: 'হাতে পেয়ে দেখে টাকা দিন', sub: 'পছন্দ না হলে ডেলিভারিম্যানের কাছে ফেরত দিন', strong: false },
    warrantyText && { icon: ShieldCheck, title: warrantyText, sub: 'শর্ত নিচে দেখুন', strong: false },
  ].filter(Boolean) as { icon: typeof Truck; title: string; sub: string | null; strong: boolean }[];
  if (!rows.length) return null;
  return (
    <ul className="divide-y rounded-xl border font-bangla">
      {rows.map((r) => (
        <li key={r.title} className="flex items-start gap-3 px-3 py-2.5">
          <r.icon className={cn('mt-0.5 h-5 w-5 shrink-0', r.strong ? 'text-primary' : 'text-emerald-600')} aria-hidden />
          <div className="min-w-0">
            <p className={cn('text-[15px] leading-snug', r.strong ? 'font-bold text-primary' : 'font-semibold')}>{r.title}</p>
            {r.sub && <p className="text-[13px] leading-snug text-muted-foreground">{r.sub}</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}

interface DetailsProps {
  freeShipping: boolean;
  warrantyText?: string | null;
  warrantyTerms?: string | null;
  faqs?: { q: string; a: string }[] | null;
}

/** Delivery, payment, return and warranty in full, then questions (product's own first). Adds FAQ structured data. */
export function PurchaseDetailsSection({ freeShipping, warrantyText, warrantyTerms, faqs }: DetailsProps) {
  const { data: info } = usePurchaseInfo();
  const { data: rates } = useShippingRates();
  const charge = deliveryCharge(freeShipping, rates);
  const time = deliveryTime(info);

  const cards = [
    charge && { icon: Truck, title: 'ডেলিভারি', body: [charge, time && `সময়: ${time}`].filter(Boolean).join('। ') },
    (info?.cash_on_delivery || info?.check_before_pay) && {
      icon: Banknote, title: 'পেমেন্ট',
      body: [info?.cash_on_delivery && 'ক্যাশ অন ডেলিভারি, অগ্রিম টাকা লাগবে না', info?.check_before_pay && 'পণ্য হাতে পেয়ে দেখে তারপর টাকা দিন'].filter(Boolean).join('। '),
    },
    info?.return_policy && { icon: RotateCcw, title: 'ফেরত ও বদল', body: info.return_policy },
    warrantyText && { icon: ShieldCheck, title: 'গ্যারান্টি', body: [warrantyText, warrantyTerms].filter(Boolean).join('। ') },
  ].filter(Boolean) as { icon: typeof Truck; title: string; body: string }[];

  const general = [
    time && { q: 'অর্ডার করলে কতদিনে পাবো?', a: `সাধারণত ${time}।` },
    charge && { q: 'ডেলিভারি চার্জ কত?', a: `${charge}।` },
    info?.cash_on_delivery && { q: 'আগে টাকা দিতে হবে?', a: `না। পণ্য হাতে পেয়ে টাকা দেবেন${info.check_before_pay ? ', দেখে নিয়ে তারপর' : ''}।` },
    info?.return_policy && { q: 'পণ্য ভাঙা বা ত্রুটিপূর্ণ হলে কী হবে?', a: info.return_policy },
  ].filter(Boolean) as { q: string; a: string }[];
  const own = (faqs || []).filter((f) => f.q?.trim() && f.a?.trim());
  const ownQs = new Set(own.map((f) => f.q.trim()));
  const all = [...own, ...general.filter((g) => !ownQs.has(g.q))];

  const jsonLd = all.length ? JSON.stringify({
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: all.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  }).replace(/</g, '\\u003c') : null;

  if (!cards.length && !all.length) return null;
  return (
    <section className="mt-8 space-y-6 font-bangla md:mt-12" aria-label="ডেলিভারি, পেমেন্ট ও প্রশ্ন">
      {cards.length > 0 && (
        <div>
          <h2 className="mb-3 text-xl font-bold md:text-2xl">অর্ডার, ডেলিভারি ও গ্যারান্টি</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {cards.map((c) => (
              <div key={c.title} className="flex gap-3 rounded-xl border bg-card p-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"><c.icon className="h-5 w-5" /></span>
                <div>
                  <p className="font-semibold">{c.title}</p>
                  <p className="mt-0.5 text-[15px] leading-relaxed text-muted-foreground">{c.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {all.length > 0 && (
        <div>
          <h2 className="mb-2 flex items-center gap-2 text-xl font-bold md:text-2xl"><BadgeCheck className="h-5 w-5 text-primary" />সাধারণ প্রশ্ন</h2>
          <Accordion type="multiple" className="rounded-xl border px-4">
            {all.map((f, i) => (
              <AccordionItem key={i} value={`q${i}`} className={i === all.length - 1 ? 'border-b-0' : undefined}>
                <AccordionTrigger className="text-left text-[15px] font-semibold">{f.q}</AccordionTrigger>
                <AccordionContent className="whitespace-pre-line text-[15px] leading-relaxed text-muted-foreground">{f.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
          {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />}
        </div>
      )}
    </section>
  );
}
