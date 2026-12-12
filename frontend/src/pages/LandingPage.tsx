import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { landingApi } from '@/lib/landingPages';
import { useProduct } from '@/hooks/useProducts';
import { trackMetaEvent } from '@/lib/metaPixel';
import { bnTaka } from '@/lib/bnNumber';
import { isV2 } from '@/lib/lp/model';
import Render, { goOrder } from '@/components/landing/v2/Render';
import InlineOrder from '@/components/landing/v2/InlineOrder';
import CustomHtmlFrame from '@/components/landing/CustomHtmlFrame';
import NotFound from './NotFound';

function setMeta(name: string, content: string | null, attr: 'name' | 'property' = 'name') {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${name}"]`);
  if (!content) { el?.remove(); return; }
  if (!el) { el = document.createElement('meta'); el.setAttribute(attr, name); document.head.appendChild(el); }
  el.setAttribute('content', content);
}

/** Public landing page: /lp/:slug. No site header or footer; the order form sits inside the page. */
export default function LandingPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const { data, isLoading, isError } = useQuery({ queryKey: ['landing-page', slug], queryFn: () => landingApi.get(slug), staleTime: 60_000, retry: false });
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

  useEffect(() => {
    if (!page || page.status !== 'published' || viewed.current === page.id) return;
    viewed.current = page.id;
    landingApi.view(page.slug);
  }, [page]);
  useEffect(() => {
    if (!product || page?.status !== 'published') return;
    trackMetaEvent('ViewContent', { content_ids: [product.id], content_name: product.name_en, content_type: 'product', value: product.price, currency: 'BDT', content_category: product.categories?.[0]?.name_en });
  }, [product?.id, page?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const el = document.getElementById('order');
    if (!el || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(([e]) => setBarVisible(!e.isIntersecting), { threshold: 0.05 });
    io.observe(el);
    return () => io.disconnect();
  }, [page, product]);

  if (isLoading) return <div className="flex min-h-screen items-center justify-center"><Loader2 className="h-8 w-8 animate-spin" /></div>;
  if (isError || !page) return <NotFound />;

  const content: any = page.content;
  const v2 = isV2(content);
  const theme = v2 ? content.theme : null;
  const draft = page.status !== 'published';
  const order = (t: any, o?: any) => <InlineOrder product={product} theme={t} opts={o} />;

  return (
    <div>
      {draft && <div className="sticky top-0 z-50 bg-amber-400 px-3 py-1 text-center text-sm font-bold text-black">Draft — only you can see this</div>}
      {page.mode === 'html' ? (
        <>
          <CustomHtmlFrame html={page.custom_html || ''} />
          {v2 && <div style={{ background: theme.bg, padding: '40px 16px 90px' }}><div style={{ maxWidth: 680, margin: '0 auto' }}>{order(theme)}</div></div>}
        </>
      ) : v2 ? (
        <Render content={content} product={product} checkout={(w) => order(theme, w.props)} />
      ) : (
        <p className="p-8 text-center">This page uses an old format. Open it in the editor and re-create it from a template.</p>
      )}
      {product && barVisible && theme && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-white/95 p-3 shadow-[0_-4px_20px_rgba(0,0,0,.12)] backdrop-blur md:hidden">
          <button type="button" onClick={goOrder} className="flex w-full items-center justify-between rounded-xl px-5 py-3.5 text-base font-extrabold" style={{ background: theme.accent, color: theme.accentText }}>
            <span>অর্ডার করুন</span><span>{bnTaka(product.price)}</span>
          </button>
        </div>
      )}
    </div>
  );
}
