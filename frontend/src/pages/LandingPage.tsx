import { Suspense, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { landingApi } from '@/lib/landingPages';
import { useProduct } from '@/hooks/useProducts';
import { trackMetaEvent } from '@/lib/metaPixel';
import { bnTaka } from '@/lib/bnNumber';
import LandingRenderer, { goOrder, themeVars } from '@/components/landing/LandingRenderer';
import LandingCheckout from '@/components/landing/LandingCheckout';
import CustomHtmlFrame from '@/components/landing/CustomHtmlFrame';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import NotFound from './NotFound';

const CheckoutModal = lazyWithRetry(() => import('@/components/checkout/CheckoutModal'));

function setMeta(name: string, content: string | null, attr: 'name' | 'property' = 'name') {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${name}"]`);
  if (!content) { el?.remove(); return; }
  if (!el) { el = document.createElement('meta'); el.setAttribute(attr, name); document.head.appendChild(el); }
  el.setAttribute('content', content);
}

/** Public landing page: /lp/:slug. Shows no site header or footer; the order form is the shop's own. */
export default function LandingPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const { data, isLoading, isError } = useQuery({
    queryKey: ['landing-page', slug],
    queryFn: () => landingApi.get(slug),
    staleTime: 60_000,
    retry: false,
  });
  const page = data?.page;
  const { data: product } = useProduct(data?.product?.slug || '');
  const [barVisible, setBarVisible] = useState(true);
  const viewed = useRef('');

  useEffect(() => {
    if (!page) return;
    const prev = document.title;
    document.title = page.seo_title || page.title;
    setMeta('description', page.seo_description);
    setMeta('robots', page.noindex || page.status !== 'published' ? 'noindex,nofollow' : null);
    setMeta('og:title', page.seo_title || page.title, 'property');
    setMeta('og:description', page.seo_description, 'property');
    setMeta('og:image', page.og_image, 'property');
    return () => { document.title = prev; setMeta('robots', null); setMeta('description', null); setMeta('og:title', null, 'property'); setMeta('og:description', null, 'property'); setMeta('og:image', null, 'property'); };
  }, [page]);

  // One visit count and one ViewContent per page open (same event the product page sends).
  useEffect(() => {
    if (!page || page.status !== 'published' || viewed.current === page.id) return;
    viewed.current = page.id;
    landingApi.view(page.slug);
  }, [page]);
  useEffect(() => {
    if (!product || page?.status !== 'published') return;
    trackMetaEvent('ViewContent', {
      content_ids: [product.id], content_name: product.name_en, content_type: 'product',
      value: product.price, currency: 'BDT', content_category: product.categories?.[0]?.name_en,
    });
  }, [product?.id, page?.id]);

  useEffect(() => {
    const el = document.getElementById('order');
    if (!el || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(([e]) => setBarVisible(!e.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, [page, product]);

  if (isLoading) return <div className="flex min-h-screen items-center justify-center"><Loader2 className="h-8 w-8 animate-spin" /></div>;
  if (isError || !page) return <NotFound />;

  const content = page.content as any;
  const theme = content?.theme;
  const draft = page.status !== 'published';

  return (
    <div>
      {draft && <div className="sticky top-0 z-50 bg-amber-400 px-3 py-1 text-center text-sm font-bold text-black">খসড়া — শুধু আপনি দেখছেন</div>}
      {page.mode === 'html' ? (
        <>
          <CustomHtmlFrame html={page.custom_html || ''} />
          <div style={themeVars(theme)} className="px-4 py-12"><LandingCheckout product={product} title="অর্ডার করুন" /></div>
        </>
      ) : (
        <LandingRenderer content={content} product={product} />
      )}
      {product && barVisible && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-white/95 p-3 shadow-[0_-4px_20px_rgba(0,0,0,.12)] backdrop-blur md:hidden" style={theme ? themeVars(theme) : undefined}>
          <button type="button" onClick={goOrder} className="flex w-full items-center justify-between rounded-xl px-5 py-3.5 text-base font-extrabold" style={{ background: theme?.accent || '#16a34a', color: theme?.accentText || '#fff' }}>
            <span>অর্ডার করুন</span><span>{bnTaka(product.price)}</span>
          </button>
        </div>
      )}
      <Suspense fallback={null}><CheckoutModal /></Suspense>
    </div>
  );
}
