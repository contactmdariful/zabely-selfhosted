import { CSSProperties, ReactNode, createContext, useContext } from 'react';
import { Star, Check } from 'lucide-react';
import { Block, LandingTheme, PageContent } from '@/lib/landingPages';
import { bnTaka } from '@/lib/bnNumber';
import LandingCheckout from './LandingCheckout';

interface Ctx { product: any; edit: boolean }
const LpCtx = createContext<Ctx>({ product: null, edit: false });

const FONTS: Record<LandingTheme['font'], string> = {
  hind: "'Hind Siliguri','Noto Sans Bengali',system-ui,sans-serif",
  serif: "'Noto Serif Bengali','Hind Siliguri',Georgia,serif",
  sans: "system-ui,'Noto Sans Bengali',sans-serif",
};

export function themeVars(t: LandingTheme): CSSProperties {
  return {
    '--lp-bg': t.bg, '--lp-surface': t.surface, '--lp-text': t.text, '--lp-muted': t.muted, '--lp-accent': t.accent,
    '--lp-accent-text': t.accentText, '--lp-deep': t.deep, '--lp-radius': `${t.radius}px`,
    '--lp-line': t.dark ? 'rgba(255,255,255,.14)' : 'rgba(0,0,0,.1)', fontFamily: FONTS[t.font], background: t.bg, color: t.text,
  } as CSSProperties;
}

const fill = (s: any, p: any) => String(s ?? '').replace(/\{name\}/g, p?.name_en ?? 'আপনার প্রোডাক্ট').replace(/\{price\}/g, p ? String(Math.round(p.price)) : '০');

export const goOrder = () => document.getElementById('order')?.scrollIntoView({ behavior: 'smooth', block: 'center' });

export function videoSrc(url: string): { kind: 'iframe' | 'file'; src: string } | null {
  const u = (url || '').trim();
  if (!u) return null;
  const yt = u.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/);
  if (yt) return { kind: 'iframe', src: `https://www.youtube-nocookie.com/embed/${yt[1]}?rel=0` };
  const vm = u.match(/vimeo\.com\/(\d+)/);
  if (vm) return { kind: 'iframe', src: `https://player.vimeo.com/video/${vm[1]}` };
  const fb = u.match(/facebook\.com\/.+\/videos\//);
  if (fb) return { kind: 'iframe', src: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(u)}&show_text=0` };
  if (/^https?:\/\//.test(u) || u.startsWith('/')) return { kind: 'file', src: u };
  return null;
}

function Video({ url, poster }: { url: string; poster?: string }) {
  const v = videoSrc(url);
  if (!v) return <div className="flex aspect-video w-full items-center justify-center rounded-[var(--lp-radius)] bg-black/10 text-sm opacity-70">ভিডিও লিংক দিন</div>;
  return (
    <div className="aspect-video w-full overflow-hidden rounded-[var(--lp-radius)] bg-black shadow-xl">
      {v.kind === 'iframe'
        ? <iframe src={v.src} title="ভিডিও" loading="lazy" allow="accelerometer; encrypted-media; picture-in-picture" allowFullScreen className="h-full w-full border-0" />
        : <video src={v.src} poster={poster || undefined} controls playsInline preload="none" className="h-full w-full object-cover" />}
    </div>
  );
}

function Img({ src, alt, className = '' }: { src?: string; alt: string; className?: string }) {
  if (!src) return <div className={`flex items-center justify-center bg-black/5 text-xs opacity-60 ${className}`}>ছবি দিন</div>;
  return <img src={src} alt={alt} loading="lazy" decoding="async" className={`object-cover ${className}`} />;
}

const Cta = ({ children, onClick }: { children: ReactNode; onClick?: () => void }) => (
  <button type="button" onClick={onClick ?? goOrder}
    className="inline-flex items-center justify-center rounded-[var(--lp-radius)] bg-[color:var(--lp-accent)] px-8 py-4 text-lg font-extrabold text-[color:var(--lp-accent-text)] shadow-lg transition active:scale-[.98]">
    {children}
  </button>
);

const Wrap = ({ children, tone = 'bg', className = '' }: { children: ReactNode; tone?: 'bg' | 'surface' | 'deep' | 'accent'; className?: string }) => {
  const bg = { bg: 'bg-[color:var(--lp-bg)]', surface: 'bg-[color:var(--lp-surface)]', deep: 'bg-[color:var(--lp-deep)] text-white', accent: 'bg-[color:var(--lp-accent)] text-[color:var(--lp-accent-text)]' }[tone];
  return <section className={`${bg} ${className}`}><div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 md:py-16">{children}</div></section>;
};
const H2 = ({ children, center = true }: { children: ReactNode; center?: boolean }) => (
  <h2 className={`mb-8 text-2xl font-extrabold leading-tight sm:text-3xl md:text-4xl ${center ? 'text-center' : ''}`}>{children}</h2>
);

function Price({ product }: { product: any }) {
  if (!product) return null;
  return (
    <div className="flex flex-wrap items-baseline gap-3">
      <span className="text-3xl font-extrabold text-[color:var(--lp-accent)] sm:text-4xl">{bnTaka(product.price)}</span>
      {product.compare_price > product.price && <span className="text-lg line-through opacity-60">{bnTaka(product.compare_price)}</span>}
    </div>
  );
}

function Hero({ b, product }: { b: Block; product: any }) {
  const p = b.props;
  const img = p.image || product?.images?.[0]?.image_url;
  const bullets: string[] = p.bullets || [];
  const text = (
    <div className="space-y-5">
      {p.eyebrow && <span className="inline-block rounded-full bg-[color:var(--lp-accent)] px-4 py-1 text-sm font-bold text-[color:var(--lp-accent-text)]">{fill(p.eyebrow, product)}</span>}
      <h1 className="text-3xl font-extrabold leading-tight sm:text-4xl md:text-5xl">{fill(p.title, product)}</h1>
      {p.subtitle && <p className="text-lg opacity-80 md:text-xl">{fill(p.subtitle, product)}</p>}
      <Price product={product} />
      {bullets.length > 0 && <ul className="space-y-2">{bullets.map((x, i) => <li key={i} className="flex items-center gap-2 font-semibold"><Check className="h-5 w-5 shrink-0 text-[color:var(--lp-accent)]" />{fill(x, product)}</li>)}</ul>}
      <Cta>{p.cta || 'অর্ডার করুন'}</Cta>
    </div>
  );
  if (b.variant === 'full') {
    return (
      <section className="relative isolate flex min-h-[85vh] items-end overflow-hidden bg-[color:var(--lp-deep)] text-white">
        {img && <img src={img} alt={product?.name_en || ''} className="absolute inset-0 -z-10 h-full w-full object-cover opacity-70" />}
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
        <div className="mx-auto w-full max-w-6xl px-4 pb-12 pt-32 sm:px-6"><div className="max-w-xl">{text}</div></div>
      </section>
    );
  }
  if (b.variant === 'center') {
    return (
      <Wrap tone="bg"><div className="mx-auto max-w-3xl space-y-6 text-center [&_ul]:mx-auto [&_ul]:w-fit [&_div]:justify-center">
        {text}
        <Img src={img} alt={product?.name_en || ''} className="mx-auto mt-6 aspect-square w-full max-w-md rounded-[var(--lp-radius)] shadow-2xl" />
      </div></Wrap>
    );
  }
  if (b.variant === 'video') {
    return (
      <Wrap tone="surface"><div className="grid items-center gap-8 md:grid-cols-2">{text}<Video url={p.video} poster={img} /></div></Wrap>
    );
  }
  return (
    <Wrap tone="bg"><div className="grid items-center gap-8 md:grid-cols-2">{text}<Img src={img} alt={product?.name_en || ''} className="aspect-square w-full rounded-[var(--lp-radius)] shadow-2xl" /></div></Wrap>
  );
}

function Problem({ b }: { b: Block }) {
  const items: any[] = b.props.items || [];
  return (
    <Wrap tone="surface">
      <H2>{b.props.title}</H2>
      {b.variant === 'list'
        ? <ul className="mx-auto max-w-2xl space-y-4">{items.map((x, i) => <li key={i} className="rounded-[var(--lp-radius)] border-l-4 border-[color:var(--lp-accent)] bg-[color:var(--lp-bg)] p-4"><p className="font-bold">{x.title}</p><p className="opacity-75">{x.text}</p></li>)}</ul>
        : <div className="grid gap-4 md:grid-cols-3">{items.map((x, i) => <div key={i} className="rounded-[var(--lp-radius)] border border-[color:var(--lp-line)] bg-[color:var(--lp-bg)] p-5"><p className="mb-1 text-lg font-bold">{x.title}</p><p className="opacity-75">{x.text}</p></div>)}</div>}
    </Wrap>
  );
}

function Solution({ b, product }: { b: Block; product: any }) {
  const img = b.props.image || product?.images?.[1]?.image_url;
  return (
    <Wrap tone="deep"><div className="grid items-center gap-8 md:grid-cols-2">
      {img && <Img src={img} alt="" className="aspect-[4/3] w-full rounded-[var(--lp-radius)]" />}
      <div className={img ? '' : 'mx-auto max-w-2xl text-center md:col-span-2'}><h2 className="mb-4 text-2xl font-extrabold sm:text-3xl md:text-4xl">{fill(b.props.title, product)}</h2><p className="text-lg leading-relaxed opacity-90">{fill(b.props.text, product)}</p></div>
    </div></Wrap>
  );
}

function Benefits({ b, product }: { b: Block; product: any }) {
  const items: any[] = b.props.items || [];
  return (
    <Wrap tone="bg">
      <H2>{fill(b.props.title, product)}</H2>
      {b.variant === 'rows'
        ? <div className="mx-auto max-w-2xl divide-y divide-[color:var(--lp-line)]">{items.map((x, i) => <div key={i} className="flex items-start gap-4 py-4"><span className="text-3xl">{x.icon}</span><div><p className="text-lg font-bold">{x.title}</p><p className="opacity-75">{x.text}</p></div></div>)}</div>
        : b.variant === 'icons'
          ? <div className="grid grid-cols-2 gap-5 md:grid-cols-3">{items.map((x, i) => <div key={i} className="text-center"><div className="mx-auto mb-3 flex h-20 w-20 items-center justify-center rounded-full bg-[color:var(--lp-accent)] text-4xl text-[color:var(--lp-accent-text)]">{x.icon}</div><p className="font-bold">{x.title}</p><p className="text-sm opacity-75">{x.text}</p></div>)}</div>
          : <div className="grid grid-cols-2 gap-4 md:grid-cols-4">{items.map((x, i) => <div key={i} className="rounded-[var(--lp-radius)] border border-[color:var(--lp-line)] bg-[color:var(--lp-surface)] p-4 text-center"><div className="mb-2 text-4xl">{x.icon}</div><p className="font-bold">{x.title}</p><p className="text-sm opacity-75">{x.text}</p></div>)}</div>}
    </Wrap>
  );
}

function Gallery({ b, product }: { b: Block; product: any }) {
  const own: string[] = (b.props.images || []).filter(Boolean);
  const imgs = own.length ? own : (product?.images || []).map((i: any) => i.image_url).slice(0, 6);
  return (
    <Wrap tone="surface">
      <H2>{b.props.title}</H2>
      {b.variant === 'strip'
        ? <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-3">{imgs.map((s: string, i: number) => <Img key={i} src={s} alt="" className="aspect-[3/4] w-64 shrink-0 snap-center rounded-[var(--lp-radius)]" />)}</div>
        : <div className="grid grid-cols-2 gap-3 md:grid-cols-3">{imgs.map((s: string, i: number) => <Img key={i} src={s} alt="" className="aspect-square w-full rounded-[var(--lp-radius)]" />)}</div>}
      {imgs.length === 0 && <p className="text-center text-sm opacity-60">ছবি যোগ করুন</p>}
    </Wrap>
  );
}

function VideoBlock({ b }: { b: Block }) {
  return <Wrap tone="bg"><H2>{b.props.title}</H2><div className="mx-auto max-w-3xl"><Video url={b.props.url} poster={b.props.poster} /></div></Wrap>;
}

function Stars({ n }: { n: number }) {
  return <div className="flex gap-0.5" aria-label={`${n} স্টার`}>{Array.from({ length: 5 }, (_, i) => <Star key={i} className={`h-4 w-4 ${i < n ? 'fill-amber-400 text-amber-400' : 'text-gray-300'}`} />)}</div>;
}

function Reviews({ b }: { b: Block }) {
  const items: any[] = b.props.items || [];
  return (
    <Wrap tone="surface">
      <H2>{b.props.title}</H2>
      {b.variant === 'quote'
        ? <div className="mx-auto max-w-3xl space-y-8">{items.map((x, i) => <figure key={i} className="text-center"><blockquote className="text-xl font-semibold leading-relaxed md:text-2xl">“{x.text}”</blockquote><figcaption className="mt-3 text-sm opacity-70">{x.name}{x.place ? `, ${x.place}` : ''}</figcaption></figure>)}</div>
        : <div className="grid gap-4 md:grid-cols-3">{items.map((x, i) => <figure key={i} className="rounded-[var(--lp-radius)] border border-[color:var(--lp-line)] bg-[color:var(--lp-bg)] p-5"><Stars n={x.stars ?? 5} /><blockquote className="my-3 leading-relaxed">{x.text}</blockquote><figcaption className="text-sm font-bold">{x.name}<span className="font-normal opacity-60">{x.place ? ` · ${x.place}` : ''}</span></figcaption></figure>)}</div>}
    </Wrap>
  );
}

function Steps({ b }: { b: Block }) {
  const items: any[] = b.props.items || [];
  const num = (i: number) => <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[color:var(--lp-accent)] font-extrabold text-[color:var(--lp-accent-text)]">{i + 1}</span>;
  return (
    <Wrap tone="bg">
      <H2>{b.props.title}</H2>
      {b.variant === 'cards'
        ? <div className="grid gap-4 md:grid-cols-3">{items.map((x, i) => <div key={i} className="rounded-[var(--lp-radius)] border border-[color:var(--lp-line)] bg-[color:var(--lp-surface)] p-5">{num(i)}<p className="mt-3 text-lg font-bold">{x.title}</p><p className="opacity-75">{x.text}</p></div>)}</div>
        : <ol className="mx-auto max-w-2xl space-y-6">{items.map((x, i) => <li key={i} className="flex gap-4">{num(i)}<div><p className="text-lg font-bold">{x.title}</p><p className="opacity-75">{x.text}</p></div></li>)}</ol>}
    </Wrap>
  );
}

function Compare({ b }: { b: Block }) {
  const p = b.props;
  const col = (label: string, img: string, text: string, good: boolean) => (
    <div className={`overflow-hidden rounded-[var(--lp-radius)] border ${good ? 'border-[color:var(--lp-accent)] shadow-lg' : 'border-[color:var(--lp-line)]'} bg-[color:var(--lp-surface)]`}>
      <div className={`px-4 py-2 text-center font-extrabold ${good ? 'bg-[color:var(--lp-accent)] text-[color:var(--lp-accent-text)]' : 'bg-black/10'}`}>{label}</div>
      {img && <Img src={img} alt={label} className="aspect-[4/3] w-full" />}
      <p className="p-4 text-center">{text}</p>
    </div>
  );
  return <Wrap tone="bg"><H2>{p.title}</H2><div className="mx-auto grid max-w-3xl gap-4 sm:grid-cols-2">{col(p.beforeLabel, p.beforeImage, p.beforeText, false)}{col(p.afterLabel, p.afterImage, p.afterText, true)}</div></Wrap>;
}

function Offer({ b, product }: { b: Block; product: any }) {
  const p = b.props;
  if (b.variant === 'band') {
    return <Wrap tone="accent"><div className="flex flex-col items-center gap-4 text-center md:flex-row md:justify-between md:text-left"><div>{p.badge && <p className="mb-1 text-sm font-bold uppercase tracking-wide opacity-90">{p.badge}</p>}<h2 className="text-2xl font-extrabold md:text-3xl">{fill(p.title, product)}</h2><p className="mt-1 opacity-90">{fill(p.text, product)}</p></div><button type="button" onClick={goOrder} className="shrink-0 rounded-[var(--lp-radius)] bg-white px-8 py-4 text-lg font-extrabold text-black shadow-lg">{p.cta}</button></div></Wrap>;
  }
  return (
    <Wrap tone="bg"><div className="mx-auto max-w-2xl rounded-[var(--lp-radius)] border-2 border-dashed border-[color:var(--lp-accent)] bg-[color:var(--lp-surface)] p-6 text-center shadow-lg md:p-10">
      {p.badge && <span className="mb-3 inline-block rounded-full bg-[color:var(--lp-accent)] px-4 py-1 text-sm font-bold text-[color:var(--lp-accent-text)]">{p.badge}</span>}
      <h2 className="text-2xl font-extrabold md:text-3xl">{fill(p.title, product)}</h2>
      <p className="my-3 text-lg opacity-80">{fill(p.text, product)}</p>
      <div className="mb-5 flex justify-center"><Price product={product} /></div>
      <Cta>{p.cta}</Cta>
    </div></Wrap>
  );
}

function Faq({ b, product }: { b: Block; product: any }) {
  const items: any[] = b.props.items || [];
  return (
    <Wrap tone="surface"><H2>{b.props.title}</H2>
      <div className="mx-auto max-w-2xl space-y-3">{items.map((x, i) => (
        <details key={i} className="group rounded-[var(--lp-radius)] border border-[color:var(--lp-line)] bg-[color:var(--lp-bg)] p-4">
          <summary className="cursor-pointer list-none font-bold marker:hidden">{x.q}<span className="float-right transition group-open:rotate-45">+</span></summary>
          <p className="mt-2 opacity-80">{fill(x.a, product)}</p>
        </details>))}</div>
    </Wrap>
  );
}

function Story({ b, product }: { b: Block; product: any }) {
  const img = b.props.image;
  return <Wrap tone="surface"><div className={`mx-auto grid max-w-4xl items-center gap-8 ${img ? 'md:grid-cols-2' : ''}`}><div><h2 className="mb-4 text-2xl font-extrabold sm:text-3xl md:text-4xl">{fill(b.props.title, product)}</h2><p className="whitespace-pre-line text-lg leading-relaxed opacity-85">{fill(b.props.text, product)}</p></div>{img && <Img src={img} alt="" className="aspect-[4/3] w-full rounded-[var(--lp-radius)]" />}</div></Wrap>;
}

function CtaBand({ b }: { b: Block }) {
  return <Wrap tone="deep"><div className="text-center"><h2 className="mb-2 text-2xl font-extrabold md:text-4xl">{b.props.title}</h2><p className="mb-6 text-lg opacity-85">{b.props.text}</p><Cta>{b.props.cta}</Cta></div></Wrap>;
}

export function BlockView({ block }: { block: Block }) {
  const { product } = useContext(LpCtx);
  switch (block.type) {
    case 'hero': return <Hero b={block} product={product} />;
    case 'problem': return <Problem b={block} />;
    case 'solution': return <Solution b={block} product={product} />;
    case 'benefits': return <Benefits b={block} product={product} />;
    case 'gallery': return <Gallery b={block} product={product} />;
    case 'video': return <VideoBlock b={block} />;
    case 'reviews': return <Reviews b={block} />;
    case 'steps': return <Steps b={block} />;
    case 'compare': return <Compare b={block} />;
    case 'offer': return <Offer b={block} product={product} />;
    case 'faq': return <Faq b={block} product={product} />;
    case 'story': return <Story b={block} product={product} />;
    case 'cta': return <CtaBand b={block} />;
    case 'checkout': return <Wrap tone="surface"><LandingCheckout product={product} title={block.props.title} note={block.props.note} /></Wrap>;
    default: return null;
  }
}

/** The page body. In the editor (`edit`), a click on a block selects it instead of following buttons. */
export default function LandingRenderer({ content, product, edit = false, selectedId, onSelect }: {
  content: PageContent; product: any; edit?: boolean; selectedId?: string | null; onSelect?: (id: string) => void;
}) {
  return (
    <LpCtx.Provider value={{ product, edit }}>
      <div style={themeVars(content.theme)} className="min-h-full leading-relaxed antialiased">
        {content.blocks.map((b) => (
          <div key={b.id} id={`blk-${b.id}`}
            onClickCapture={edit ? (e) => { e.preventDefault(); e.stopPropagation(); onSelect?.(b.id); } : undefined}
            className={edit ? `relative cursor-pointer outline-offset-[-3px] hover:outline hover:outline-2 hover:outline-blue-400 ${selectedId === b.id ? 'outline outline-[3px] outline-blue-600' : ''}` : undefined}>
            <BlockView block={b} />
          </div>
        ))}
      </div>
    </LpCtx.Provider>
  );
}
