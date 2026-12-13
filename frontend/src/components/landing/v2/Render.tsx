import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, Copy, GripVertical, Trash2 } from 'lucide-react';
import { LP_ICONS } from '@/lib/lp/icons';
import type { LandingTheme, PageContent, Section, Column, Widget, Style } from '@/lib/lp/model';
import { bnTaka } from '@/lib/bnNumber';
import CustomHtmlFrame from '../CustomHtmlFrame';
import { goOrder } from '@/lib/lp/goOrder';

export interface EditHooks {
  selected?: string | null;
  onSelect: (id: string) => void;
  onText: (widgetId: string, path: string, value: string) => void;
  onAction: (id: string, action: 'up' | 'down' | 'dup' | 'del') => void;
  onDrop: (colId: string, index: number, data: { kind: 'new'; type: string } | { kind: 'move'; id: string }) => void;
}
export interface RenderProps {
  content: PageContent;
  product?: any;
  edit?: EditHooks;
  /** Renders the real order form for a `checkout` widget (public page only). */
  checkout?: (w: Widget) => ReactNode;
  /** Used by the editor's device preview: the width the page is laid out at, in px (0 = fill). */
  width?: number;
}

const FONTS: Record<string, string> = {
  hind: "'Hind Siliguri','Noto Sans Bengali',system-ui,sans-serif",
  serif: "'Noto Serif Bengali','Playfair Display',Georgia,serif",
  sans: "Inter,system-ui,-apple-system,'Noto Sans Bengali',sans-serif",
};

export function tokenColor(v: string | undefined, t: LandingTheme): string | undefined {
  if (!v) return undefined;
  const m: Record<string, string> = { bg: t.bg, surface: t.surface, text: t.text, muted: t.muted, accent: t.accent, accentText: t.accentText, deep: t.deep, white: '#ffffff', black: '#000000' };
  return m[v] ?? v;
}

const SHADOWS = ['none', '0 2px 8px rgba(0,0,0,.08)', '0 8px 24px rgba(0,0,0,.14)', '0 18px 48px rgba(0,0,0,.22)'];

export function styleCss(s: Style, t: LandingTheme): CSSProperties & Record<string, any> {
  const css: Record<string, any> = {};
  const px = (n?: number) => (n === undefined || n === null ? undefined : `${n}px`);
  if (s.color) { css.color = tokenColor(s.color, t); css['--lp-text'] = css.color; }
  if (s.size) { css['--fs'] = `${s.size}px`; css['--fst'] = `${Math.round(s.size * 1.25)}px`; }
  if (s.accent) css['--lp-accent'] = tokenColor(s.accent, t);
  if (s.accentText) css['--lp-accentText'] = tokenColor(s.accentText, t);
  if (s.surface) css['--lp-surface'] = tokenColor(s.surface, t);
  if (s.cols) css['--cols'] = s.cols;
  if (s.ratio) css['--ratio'] = s.ratio;
  if (s.layout) css['--fd'] = s.layout === 'row' ? 'row' : 'column';
  if (s.opacity !== undefined) css.opacity = s.opacity / 100;
  if (s.animDur) css['--ad'] = `${s.animDur}s`;
  if (s.animDelay) css['--adl'] = `${s.animDelay}s`;
  const grad = s.gradA && s.gradB ? (s.gradType === 'radial' ? `radial-gradient(circle,${tokenColor(s.gradA, t)},${s.gradC ? tokenColor(s.gradC, t) + ',' : ''}${tokenColor(s.gradB, t)})` : `linear-gradient(${s.gradAngle ?? 135}deg,${tokenColor(s.gradA, t)},${s.gradC ? tokenColor(s.gradC, t) + ',' : ''}${tokenColor(s.gradB, t)})`) : '';
  if (grad && s.textGrad) { css.backgroundImage = grad; css.WebkitBackgroundClip = 'text'; css.backgroundClip = 'text'; css.WebkitTextFillColor = 'transparent'; }
  if (s.align) { css['--jc'] = s.align === 'left' ? 'flex-start' : s.align === 'right' ? 'flex-end' : 'center'; css['--ai'] = css['--jc']; }
  if (s.weight) css.fontWeight = s.weight;
  if (s.align) css.textAlign = s.align;
  if (s.italic) css.fontStyle = 'italic';
  if (s.lineHeight) css.lineHeight = s.lineHeight;
  if (s.letterSpacing !== undefined) css.letterSpacing = `${s.letterSpacing}px`;
  if (s.font && s.font !== 'inherit') css.fontFamily = FONTS[s.font];
  if (s.bg) css.backgroundColor = tokenColor(s.bg, t);
  if (s.bgImage) {
    const o = (s.overlay ?? 0) / 100;
    const layer = grad && !s.textGrad ? `linear-gradient(${s.gradAngle ?? 135}deg,color-mix(in srgb,${tokenColor(s.gradA, t)} ${Math.round((o || 0.55) * 100)}%,transparent),color-mix(in srgb,${tokenColor(s.gradB, t)} ${Math.round((o || 0.55) * 100)}%,transparent))` : o > 0 ? `linear-gradient(rgba(0,0,0,${o}),rgba(0,0,0,${o}))` : '';
    css.backgroundImage = `${layer ? layer + ',' : ''}url("${s.bgImage}")`;
    css.backgroundSize = 'cover'; css.backgroundPosition = 'center';
  } else if (grad && !s.textGrad) css.backgroundImage = grad;
  if (s.padT !== undefined) css.paddingTop = px(s.padT);
  if (s.padR !== undefined) css.paddingRight = px(s.padR);
  if (s.padB !== undefined) css.paddingBottom = px(s.padB);
  if (s.padL !== undefined) css.paddingLeft = px(s.padL);
  if (s.marT !== undefined) css.marginTop = px(s.marT);
  if (s.marB !== undefined) css.marginBottom = px(s.marB);
  if (s.radius !== undefined) { css.borderRadius = px(s.radius); css.overflow = s.radius > 0 ? 'hidden' : undefined; }
  if (s.borderW) { css.border = `${s.borderW}px solid ${tokenColor(s.borderColor || 'muted', t)}`; }
  if (s.shadow) css.boxShadow = SHADOWS[s.shadow];
  if (s.maxW) { css.maxWidth = px(s.maxW); css.width = '100%'; css.marginLeft = s.align === 'left' ? 0 : 'auto'; css.marginRight = s.align === 'right' ? 0 : 'auto'; }
  if (s.minH) css.minHeight = px(s.minH);
  return css;
}

/** CSS text for one node's declarations; every property is !important so a device rule beats the inline base style. */
const decl = (css: Record<string, any>) => Object.entries(css).filter(([, v]) => v !== undefined && v !== null && v !== '')
  .map(([k, v]) => `${k.startsWith('--') ? k : k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())}:${typeof v === 'number' && !k.startsWith('--') && !['fontWeight', 'lineHeight', 'opacity', 'zIndex'].includes(k) ? v + 'px' : v}!important`).join(';');
const BP = { desktop: '(min-width:1024px)', tablet: '(min-width:720px) and (max-width:1023px)', mobile: '(max-width:719px)' };

function deviceRules(content: PageContent, theme: LandingTheme, edit: boolean): string {
  const out: string[] = [];
  const one = (id: string, st: Style, isCol: boolean) => {
    for (const dev of ['desktop', 'tablet', 'mobile'] as const) {
      const o: any = dev === 'desktop' ? (st.hide ? { hide: true } : null) : dev === 'tablet' ? st.t : st.m;
      if (!o) continue;
      const { hide, span, ...rest } = o as Style;
      const css: Record<string, any> = dev === 'desktop' ? {} : styleCss(rest, theme);
      if (hide) { if (edit) css.opacity = 0.3; else css.display = 'none'; }
      if (span && isCol) css.gridColumn = `span ${span}`;
      const d = decl(css);
      if (d) out.push(`@container ${BP[dev]}{.lp-root [data-id="${id}"]{${d}}}`);
    }
  };
  for (const s of content.sections) {
    one(s.id, s.style, false);
    for (const c of s.columns) { one(c.id, c.style, true); for (const w of c.widgets) one(w.id, w.style, false); }
  }
  return out.join('\n');
}

const fx = (s: Style) => [s.loop ? `lp-l-${s.loop}` : '', s.hover ? `lp-h-${s.hover}` : ''].filter(Boolean).join(' ');

const CSS = `
@keyframes lp-fade{from{opacity:0}to{opacity:1}}
@keyframes lp-up{from{opacity:0;transform:translateY(34px)}to{opacity:1;transform:none}}
@keyframes lp-down{from{opacity:0;transform:translateY(-34px)}to{opacity:1;transform:none}}
@keyframes lp-left{from{opacity:0;transform:translateX(-44px)}to{opacity:1;transform:none}}
@keyframes lp-right{from{opacity:0;transform:translateX(44px)}to{opacity:1;transform:none}}
@keyframes lp-zoom{from{opacity:0;transform:scale(.8)}to{opacity:1;transform:none}}
@keyframes lp-flip{from{opacity:0;transform:perspective(600px) rotateX(-40deg)}to{opacity:1;transform:none}}
@keyframes lp-bounce{0%{opacity:0;transform:translateY(40px)}55%{opacity:1;transform:translateY(-12px)}75%{transform:translateY(5px)}100%{transform:none}}
@keyframes lp-pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.07)}}
@keyframes lp-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}
@keyframes lp-shake{0%,86%,100%{transform:none}88%{transform:translateX(-5px)}91%{transform:translateX(5px)}94%{transform:translateX(-4px)}97%{transform:translateX(4px)}}
@keyframes lp-glow{0%,100%{filter:drop-shadow(0 0 0 transparent)}50%{filter:drop-shadow(0 0 14px var(--lp-accent))}}
@keyframes lp-swing{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}
@keyframes lp-spin{to{transform:rotate(360deg)}}
@keyframes lp-marq{from{transform:translateX(0)}to{transform:translateX(-50%)}}
[data-anim]:not(.lp-in){opacity:0}
[data-anim].lp-in{animation-duration:var(--ad,.7s);animation-delay:var(--adl,0s);animation-fill-mode:both;animation-timing-function:ease-out}
[data-anim=fade].lp-in{animation-name:lp-fade}[data-anim=up].lp-in{animation-name:lp-up}[data-anim=down].lp-in{animation-name:lp-down}[data-anim=left].lp-in{animation-name:lp-left}
[data-anim=right].lp-in{animation-name:lp-right}[data-anim=zoom].lp-in{animation-name:lp-zoom}[data-anim=flip].lp-in{animation-name:lp-flip}[data-anim=bounce].lp-in{animation-name:lp-bounce}
.lp-l-pulse{animation:lp-pulse 1.8s ease-in-out infinite}.lp-l-float{animation:lp-float 3.2s ease-in-out infinite}.lp-l-shake{animation:lp-shake 3s ease-in-out infinite}
.lp-l-glow{animation:lp-glow 2s ease-in-out infinite}.lp-l-swing{animation:lp-swing 2.4s ease-in-out infinite;transform-origin:top center}.lp-l-spin{animation:lp-spin 6s linear infinite}
.lp-h-lift,.lp-h-scale,.lp-h-glow,.lp-h-tilt{transition:transform .25s,box-shadow .25s,filter .25s}
.lp-h-lift:hover{transform:translateY(-8px);box-shadow:0 18px 40px rgba(0,0,0,.2)}.lp-h-scale:hover{transform:scale(1.05)}
.lp-h-glow:hover{box-shadow:0 0 0 3px var(--lp-accent),0 10px 30px color-mix(in srgb,var(--lp-accent) 45%,transparent)}.lp-h-tilt:hover{transform:rotate(-2deg) scale(1.03)}
@media (prefers-reduced-motion:reduce){[data-anim]{opacity:1!important;animation:none!important}.lp-l-pulse,.lp-l-float,.lp-l-shake,.lp-l-glow,.lp-l-swing,.lp-l-spin{animation:none}}
.lp-snap{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;scroll-behavior:smooth}.lp-snap::-webkit-scrollbar{display:none}
.lp-snap>*{scroll-snap-align:start;flex:0 0 calc((100% - var(--gap,12px)*(var(--cols,3) - 1))/var(--cols,3))}
.lp-root{container-type:inline-size;position:relative;margin:0 auto;-webkit-text-size-adjust:100%}
.lp-root *{box-sizing:border-box}
.lp-root img{max-width:100%;display:block}
.lp-row{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));margin:0 auto;width:100%}
.lp-col{min-width:0;display:flex;flex-direction:column}
.lp-fs{font-size:var(--fs)}
@container (max-width:719px){
 .lp-row{display:flex;flex-direction:column}
 .lp-col{grid-column:1/-1!important;width:100%}
 .lp-rev{flex-direction:column-reverse}
}
.lp-edit [data-lp]{cursor:pointer}
.lp-edit [data-lp]:hover{outline:1px dashed #60a5fa;outline-offset:-1px}
.lp-edit [data-lp].lp-sel{outline:2px solid #2563eb!important;outline-offset:-2px}
.lp-edit [contenteditable=true]{outline:none;cursor:text;min-width:12px}
.lp-edit [contenteditable=true]:focus{box-shadow:0 0 0 2px rgba(37,99,235,.45);border-radius:3px}
.lp-faq summary{list-style:none;cursor:pointer}.lp-faq summary::-webkit-details-marker{display:none}
`;

/** `{img0}`, `{img1}` … stand for the product's own photos, so a template shows the real product before anything is edited. */
export function resolveImg(src: string | undefined, product: any): string {
  const m = /^\{img(\d)\}$/.exec(src || '');
  if (!m) return src || '';
  const list: any[] = product?.images || [];
  return list[+m[1]]?.image_url || list[+m[1] % Math.max(list.length, 1)]?.image_url || list[0]?.image_url || '';
}

const sub = (s: any, product: any) => {
  const str = typeof s === 'string' ? s : '';
  if (!product) return str;
  return str.replace(/\{name\}/g, product.name_en || '').replace(/\{price\}/g, bnTaka(product.price)).replace(/\{compare\}/g, product.compare_price ? bnTaka(product.compare_price) : '');
};

function Rich({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return <>{parts.map((p, i) => (p.startsWith('**') && p.endsWith('**') ? <strong key={i}>{p.slice(2, -2)}</strong> : <span key={i}>{p}</span>))}</>;
}

interface Ctx { theme: LandingTheme; product?: any; edit?: EditHooks; checkout?: RenderProps['checkout'] }

/** Text that can be typed into in the editor, and is plain (with **bold**) on the live page. */
function Txt({ w, path, v, ctx, as: Tag = 'span', className, style }: { w: Widget; path: string; v: string; ctx: Ctx; as?: any; className?: string; style?: CSSProperties }) {
  if (ctx.edit) {
    return (
      <Tag
        className={className} style={{ ...style, whiteSpace: 'pre-wrap' }} contentEditable suppressContentEditableWarning
        onBlur={(e: any) => { const val = e.currentTarget.innerText.replace(/\n$/, ''); if (val !== v) ctx.edit!.onText(w.id, path, val); }}
        onClick={(e: any) => { ctx.edit!.onSelect(w.id); e.stopPropagation(); }}
        onKeyDown={(e: any) => { if (e.key === 'Enter' && Tag !== 'p' && Tag !== 'div') { e.preventDefault(); e.currentTarget.blur(); } }}
      >{v}</Tag>
    );
  }
  return <Tag className={className} style={{ ...style, whiteSpace: 'pre-line' }}><Rich text={sub(v, ctx.product)} /></Tag>;
}

function Icon({ name, size = 24, color }: { name?: string; size?: number; color?: string }) {
  if (!name) return null;
  const C = LP_ICONS[name];
  if (C) return <C width={size} height={size} color={color} strokeWidth={2} aria-hidden />;
  return <span style={{ fontSize: size, lineHeight: 1 }} aria-hidden>{name}</span>; // an emoji
}

export function videoEmbed(url: string): { kind: 'iframe' | 'file'; src: string } | null {
  if (!url) return null;
  const yt = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/);
  if (yt) return { kind: 'iframe', src: `https://www.youtube-nocookie.com/embed/${yt[1]}?rel=0` };
  const vm = url.match(/vimeo\.com\/(\d+)/);
  if (vm) return { kind: 'iframe', src: `https://player.vimeo.com/video/${vm[1]}` };
  if (/facebook\.com|fb\.watch/.test(url)) return { kind: 'iframe', src: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url)}&show_text=false` };
  return { kind: 'file', src: url };
}

export { goOrder };

function Btn({ w, ctx }: { w: Widget; ctx: Ctx }) {
  const p = w.props, t = ctx.theme;
  const kind = p.variant || 'solid';
  const bg = kind === 'solid' ? t.accent : 'transparent';
  const fg = kind === 'solid' ? t.accentText : t.accent;
  const st: CSSProperties = {
    background: bg, color: fg, border: kind === 'solid' ? 'none' : `2px solid ${t.accent}`, borderRadius: t.radius, padding: '16px 28px',
    fontWeight: 800, fontSize: 'var(--fs, 18px)', display: p.full ? 'flex' : 'inline-flex', width: p.full ? '100%' : undefined, justifyContent: 'center', alignItems: 'center', gap: 10, textDecoration: 'none',
    boxShadow: kind === 'solid' ? '0 8px 20px rgba(0,0,0,.18)' : 'none', fontFamily: 'inherit',
  };
  const inner = <>{p.icon && <Icon name={p.icon} size={22} />}<Txt w={w} path="text" v={p.text || ''} ctx={ctx} /></>;
  if (ctx.edit) return <div style={st} role="button">{inner}</div>;
  const action = p.action || 'order';
  if (action === 'order') return <button type="button" style={st} onClick={goOrder}>{inner}</button>;
  const href = action === 'call' ? `tel:${p.href}` : action === 'whatsapp' ? `https://wa.me/${String(p.href || '').replace(/\D/g, '')}` : p.href;
  return <a style={st} href={href} target={action === 'link' ? undefined : '_blank'} rel="noopener noreferrer">{inner}</a>;
}

function Countdown({ w, ctx }: { w: Widget; ctx: Ctx }) {
  const hours = Number(w.props.hours) || 24;
  const [left, setLeft] = useState(hours * 3600);
  useEffect(() => {
    if (ctx.edit) return;
    let end = 0;
    const key = `lp_cd_${w.id}`;
    try { end = Number(localStorage.getItem(key)) || 0; } catch { /* storage blocked */ }
    if (end < Date.now()) { end = Date.now() + hours * 3600_000; try { localStorage.setItem(key, String(end)); } catch { /* ignore */ } }
    const tick = () => setLeft(Math.max(0, Math.floor((end - Date.now()) / 1000)));
    tick(); const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [hours, w.id, !!ctx.edit]);
  const bn = (n: number) => String(n).padStart(2, '0').replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[+d]);
  const parts = [[Math.floor(left / 3600), 'ঘণ্টা'], [Math.floor((left % 3600) / 60), 'মিনিট'], [left % 60, 'সেকেন্ড']] as const;
  return (
    <div style={{ display: 'flex', gap: 10, justifyContent: 'var(--jc, center)' }}>
      {parts.map(([n, l]) => (
        <div key={l} style={{ background: ctx.theme.deep, color: '#fff', borderRadius: Math.min(ctx.theme.radius, 14), padding: '10px 14px', minWidth: 70, textAlign: 'center' }}>
          <div style={{ fontSize: 'var(--fs, 28px)', fontWeight: 800, lineHeight: 1.1 }}>{bn(n)}</div><div style={{ fontSize: 12, opacity: .8 }}>{l}</div>
        </div>
      ))}
    </div>
  );
}

function Compare({ w, product }: { w: Widget; product?: any }) {
  const [pos, setPos] = useState(50);
  const before = resolveImg(w.props.before, product), after = resolveImg(w.props.after, product);
  if (!before || !after) return <div style={{ padding: 24, textAlign: 'center', background: '#0001', borderRadius: 12 }}>Add a before and an after image</div>;
  return (
    <div style={{ position: 'relative', overflow: 'hidden', borderRadius: 12, aspectRatio: w.props.ratio || '4/3', userSelect: 'none' }}>
      <img src={after} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
      <img src={before} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', clipPath: `inset(0 ${100 - pos}% 0 0)` }} />
      <div style={{ position: 'absolute', top: 0, bottom: 0, left: `${pos}%`, width: 3, background: '#fff', boxShadow: '0 0 6px #0008' }} />
      <span style={{ position: 'absolute', top: 10, left: 10, background: '#000a', color: '#fff', padding: '2px 10px', borderRadius: 99, fontSize: 13 }}>{w.props.labelBefore || 'Before'}</span>
      <span style={{ position: 'absolute', top: 10, right: 10, background: '#000a', color: '#fff', padding: '2px 10px', borderRadius: 99, fontSize: 13 }}>{w.props.labelAfter || 'After'}</span>
      <input type="range" min={0} max={100} value={pos} onChange={(e) => setPos(+e.target.value)} aria-label="Compare" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, cursor: 'ew-resize' }} />
    </div>
  );
}

function Carousel({ children, autoplay, interval = 4, arrows = true, dots = true, gap = 12, edit }: { children: ReactNode[]; autoplay?: boolean; interval?: number; arrows?: boolean; dots?: boolean; gap?: number; edit?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [idx, setIdx] = useState(0);
  const [pages, setPages] = useState(1);
  const measure = () => {
    const el = ref.current; if (!el || !el.children.length) return;
    const step = (el.children[0] as HTMLElement).offsetWidth + gap;
    const per = Math.max(1, Math.round((el.clientWidth + gap) / step));
    setPages(Math.max(1, el.children.length - per + 1)); setIdx(Math.min(Math.round(el.scrollLeft / step), Math.max(0, el.children.length - per)));
  };
  useEffect(() => { measure(); const ro = new ResizeObserver(measure); if (ref.current) ro.observe(ref.current); return () => ro.disconnect(); }); // eslint-disable-line react-hooks/exhaustive-deps
  const go = (dir: number | 'next') => {
    const el = ref.current; if (!el) return;
    const step = (el.children[0] as HTMLElement).offsetWidth + gap;
    const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
    if (dir === 'next') { atEnd ? el.scrollTo({ left: 0 }) : el.scrollBy({ left: step }); } else el.scrollBy({ left: dir * step });
  };
  useEffect(() => {
    if (!autoplay || edit) return;
    const id = setInterval(() => go('next'), Math.max(1.5, interval) * 1000);
    return () => clearInterval(id);
  }, [autoplay, interval, edit]); // eslint-disable-line react-hooks/exhaustive-deps
  const btn: CSSProperties = { position: 'absolute', top: '50%', transform: 'translateY(-50%)', width: 38, height: 38, borderRadius: 99, border: 0, background: 'rgba(0,0,0,.55)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2, cursor: 'pointer', fontSize: 20, lineHeight: 1 };
  return (
    <div style={{ position: 'relative' }}>
      <div ref={ref} className="lp-snap" onScroll={measure} style={{ gap, ['--gap' as any]: `${gap}px` }}>{children}</div>
      {arrows && children.length > 1 && <><button type="button" aria-label="Previous" style={{ ...btn, left: 6 }} onClick={(e) => { e.stopPropagation(); go(-1); }}>‹</button><button type="button" aria-label="Next" style={{ ...btn, right: 6 }} onClick={(e) => { e.stopPropagation(); go(1); }}>›</button></>}
      {dots && pages > 1 && <div style={{ display: 'flex', justifyContent: 'center', gap: 7, marginTop: 12 }}>{Array.from({ length: pages }).map((_, i) => <span key={i} style={{ width: i === idx ? 22 : 8, height: 8, borderRadius: 99, background: i === idx ? 'var(--lp-accent)' : 'color-mix(in srgb, var(--lp-muted) 40%, transparent)', transition: 'width .2s' }} />)}</div>}
    </div>
  );
}

function ReviewCard({ it, w, i, ctx }: { it: any; w: Widget; i: number; ctx: Ctx }) {
  const t = ctx.theme;
  return (
    <figure style={{ margin: 0, background: t.surface, color: t.text, borderRadius: t.radius, overflow: 'hidden', boxShadow: SHADOWS[1], height: '100%', display: 'flex', flexDirection: 'column' }}>
      {it.photo && <img src={resolveImg(it.photo, ctx.product)} alt="" loading="lazy" style={{ width: '100%', aspectRatio: 'var(--ratio, 4/3)', objectFit: 'cover' }} />}
      <div style={{ padding: 18, display: 'flex', flexDirection: 'column', flex: 1 }}>
        <div style={{ display: 'flex', gap: 3, marginBottom: 8 }}>{Array.from({ length: Math.round(it.stars || 5) }).map((_, k) => <LP_ICONS.Star key={k} width={17} height={17} fill="#f59e0b" color="#f59e0b" />)}</div>
        <Txt as="blockquote" w={w} path={`items.${i}.text`} v={it.text || ''} ctx={ctx} style={{ margin: 0, lineHeight: 1.65, fontSize: 'var(--fs, clamp(15px,2.4cqw,17px))', flex: 1 }} />
        <figcaption style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 14, fontWeight: 700 }}>
          {it.image && <img src={resolveImg(it.image, ctx.product)} alt="" loading="lazy" style={{ width: 42, height: 42, borderRadius: 99, objectFit: 'cover' }} />}
          <span><Txt w={w} path={`items.${i}.name`} v={it.name || ''} ctx={ctx} /><br /><Txt w={w} path={`items.${i}.place`} v={it.place || ''} ctx={ctx} style={{ fontSize: 13, fontWeight: 400, opacity: .65 }} /></span>
        </figcaption>
      </div>
    </figure>
  );
}

function WidgetView({ w, ctx }: { w: Widget; ctx: Ctx }) {
  const t = ctx.theme, p = w.props, e = ctx.edit;
  const product = ctx.product;
  switch (w.type) {
    case 'heading': {
      const Tag = (p.tag || 'h2') as 'h1' | 'h2' | 'h3';
      const dflt = Tag === 'h1' ? 'clamp(30px,8cqw,56px)' : Tag === 'h2' ? 'clamp(24px,5.4cqw,40px)' : 'clamp(19px,3.6cqw,26px)';
      return <Tag style={{ margin: 0, fontSize: `var(--fs, ${dflt})`, fontWeight: w.style.weight || 800, lineHeight: w.style.lineHeight || 1.25 }}><Txt w={w} path="text" v={p.text || ''} ctx={ctx} /></Tag>;
    }
    case 'text':
      return <Txt as="p" w={w} path="text" v={p.text || ''} ctx={ctx} style={{ margin: 0, fontSize: 'var(--fs, clamp(16px,2.6cqw,19px))', lineHeight: w.style.lineHeight || 1.7 }} />;
    case 'image':
      const src = resolveImg(p.src, product);
      return src
        ? <img src={src} alt={p.alt || ''} loading={p.eager ? 'eager' : 'lazy'} style={{ width: '100%', height: 'auto', aspectRatio: `var(--ratio, ${p.ratio || 'auto'})`, objectFit: p.fit || 'cover', borderRadius: 'inherit' }} />
        : <div style={{ aspectRatio: `var(--ratio, ${p.ratio || '4/3'})`, background: '#0001', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#0007', fontSize: 14, borderRadius: 12 }}>Choose an image</div>;
    case 'video': {
      const v = videoEmbed(p.url);
      if (!v) return <div style={{ aspectRatio: '16/9', background: '#0001', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#0007', fontSize: 14, borderRadius: 12 }}>Paste a YouTube, Facebook or video file link</div>;
      const frame: CSSProperties = { width: '100%', aspectRatio: `var(--ratio, ${p.ratio || '16/9'})`, border: 0, display: 'block', borderRadius: 12, background: '#000', pointerEvents: e ? 'none' : undefined };
      return v.kind === 'iframe' ? <iframe src={v.src} title="Video" loading="lazy" allow="accelerometer; encrypted-media; picture-in-picture" allowFullScreen style={frame} /> : <video src={v.src} controls playsInline preload="metadata" poster={p.poster} style={{ ...frame, objectFit: 'cover' }} />;
    }
    case 'button': return <Btn w={w} ctx={ctx} />;
    case 'badge':
      return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: p.bgColor ? tokenColor(p.bgColor, t) : t.accent, color: p.color ? tokenColor(p.color, t) : t.accentText, borderRadius: 99, padding: '6px 16px', fontWeight: 700, fontSize: 'var(--fs, 14px)' }}>{p.icon && <Icon name={p.icon} size={16} />}<Txt w={w} path="text" v={p.text || ''} ctx={ctx} /></span>;
    case 'icon-box': {
      const row = p.layout === 'row';
      return (
        <div style={{ display: 'flex', flexDirection: `var(--fd, ${row ? 'row' : 'column'})` as any, alignItems: 'var(--ai, center)', gap: 14, textAlign: row ? 'left' : 'inherit' }}>
          <span style={{ flex: 'none', width: (p.iconSize || 28) + 28, height: (p.iconSize || 28) + 28, borderRadius: p.round === false ? t.radius : 99, background: p.iconBg ? tokenColor(p.iconBg, t) : 'color-mix(in srgb, var(--lp-accent) 14%, transparent)', color: p.iconColor ? tokenColor(p.iconColor, t) : t.accent, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Icon name={p.icon} size={p.iconSize || 28} /></span>
          <div style={{ minWidth: 0 }}>
            <Txt as="div" w={w} path="title" v={p.title || ''} ctx={ctx} style={{ fontWeight: 800, fontSize: 'var(--fst, clamp(17px,2.8cqw,21px))', marginBottom: 4 }} />
            <Txt as="div" w={w} path="text" v={p.text || ''} ctx={ctx} style={{ opacity: .85, lineHeight: 1.6, fontSize: 'var(--fs, clamp(15px,2.4cqw,17px))' }} />
          </div>
        </div>
      );
    }
    case 'icon-list':
      return (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 12 }}>
          {(p.items || []).map((it: any, i: number) => (
            <li key={i} style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <span style={{ flex: 'none', color: p.iconColor ? tokenColor(p.iconColor, t) : t.accent, marginTop: 3 }}><Icon name={it.icon || p.icon || 'CheckCircle2'} size={22} /></span>
              <Txt w={w} path={`items.${i}.text`} v={it.text || ''} ctx={ctx} style={{ fontSize: 'var(--fs, clamp(16px,2.6cqw,19px))', lineHeight: 1.55 }} />
            </li>
          ))}
        </ul>
      );
    case 'gallery':
      return (
        <div style={{ display: 'grid', gap: p.gap ?? 10, gridTemplateColumns: `repeat(var(--cols, ${p.cols || 3}),minmax(0,1fr))` }}>
          {(p.images || []).map((src: string, i: number) => <img key={i} src={resolveImg(src, product)} alt="" loading="lazy" style={{ width: '100%', aspectRatio: `var(--ratio, ${p.ratio || '1/1'})`, objectFit: 'cover', borderRadius: 12 }} />)}
          {(p.images || []).length === 0 && <div style={{ gridColumn: '1/-1', padding: 24, textAlign: 'center', background: '#0001', borderRadius: 12, color: '#0007' }}>Add gallery images</div>}
        </div>
      );
    case 'review':
      return (
        <figure style={{ margin: 0, background: t.surface, color: t.text, borderRadius: t.radius, padding: 20, boxShadow: SHADOWS[1], height: '100%' }}>
          <div style={{ display: 'flex', gap: 3, color: '#f59e0b', marginBottom: 10 }}>{Array.from({ length: Math.round(p.stars || 5) }).map((_, i) => <LP_ICONS.Star key={i} width={18} height={18} fill="#f59e0b" />)}</div>
          <Txt as="blockquote" w={w} path="text" v={p.text || ''} ctx={ctx} style={{ margin: 0, lineHeight: 1.65, fontSize: 'var(--fs, clamp(15px,2.4cqw,17px))' }} />
          <figcaption style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 14, fontWeight: 700 }}>
            {p.image && <img src={p.image} alt="" loading="lazy" style={{ width: 40, height: 40, borderRadius: 99, objectFit: 'cover' }} />}
            <span><Txt w={w} path="name" v={p.name || ''} ctx={ctx} /><br /><Txt w={w} path="place" v={p.place || ''} ctx={ctx} style={{ fontSize: 13, fontWeight: 400, opacity: .65 }} /></span>
          </figcaption>
        </figure>
      );
    case 'faq':
      return (
        <div style={{ display: 'grid', gap: 10 }}>
          {(p.items || []).map((it: any, i: number) => (
            <details key={i} open={!!e} className="lp-faq" style={{ fontSize: 'var(--fs, 16px)', background: t.surface, color: t.text, borderRadius: Math.min(t.radius, 16), padding: '14px 18px', boxShadow: SHADOWS[1] }}>
              <summary style={{ fontWeight: 700, display: 'flex', justifyContent: 'space-between', gap: 10 }}><Txt w={w} path={`items.${i}.q`} v={it.q || ''} ctx={ctx} /><span aria-hidden style={{ color: t.accent }}>+</span></summary>
              <Txt as="div" w={w} path={`items.${i}.a`} v={it.a || ''} ctx={ctx} style={{ marginTop: 10, opacity: .85, lineHeight: 1.65 }} />
            </details>
          ))}
        </div>
      );
    case 'price': {
      if (!product) return <div style={{ opacity: .6 }}>Price shows once a product is attached</div>;
      const off = product.compare_price && product.compare_price > product.price ? Math.round((1 - product.price / product.compare_price) * 100) : 0;
      return (
        <div style={{ display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: 12, justifyContent: 'var(--jc, center)' }}>
          <span style={{ fontSize: 'var(--fs, clamp(34px,8cqw,56px))', fontWeight: 800, color: t.accent, lineHeight: 1 }}>{bnTaka(product.price)}</span>
          {off > 0 && <span style={{ fontSize: 22, textDecoration: 'line-through', opacity: .55 }}>{bnTaka(product.compare_price)}</span>}
          {off > 0 && <span style={{ background: t.accent, color: t.accentText, borderRadius: 99, padding: '4px 12px', fontWeight: 700, fontSize: 14 }}>{off.toLocaleString('bn-BD')}% ছাড়</span>}
        </div>
      );
    }
    case 'slider': {
      const items: any[] = p.items || [];
      if (!items.length) return <div style={{ padding: 24, textAlign: 'center', background: '#0001', borderRadius: 12 }}>Add slides</div>;
      return (
        <Carousel autoplay={p.autoplay} interval={p.interval} arrows={p.arrows !== false} dots={p.dots !== false} gap={p.gap ?? 12} edit={!!e}>
          {items.map((it, i) => {
            const img = <img src={resolveImg(it.image, product)} alt={it.caption || ''} loading="lazy" draggable={false} style={{ width: '100%', aspectRatio: 'var(--ratio, 1/1)', objectFit: 'cover', borderRadius: p.radius ?? 14, display: 'block' }} />;
            return <div key={i}>{it.link && !e ? <a href={it.link} target="_blank" rel="noopener noreferrer">{img}</a> : img}{(it.caption || e) && <Txt as="div" w={w} path={`items.${i}.caption`} v={it.caption || ''} ctx={ctx} style={{ textAlign: 'center', marginTop: 8, fontSize: 14, opacity: .85 }} />}</div>;
          })}
        </Carousel>
      );
    }
    case 'reviews': {
      const items: any[] = p.items || [];
      if (p.layout === 'grid') return <div style={{ display: 'grid', gap: p.gap ?? 16, gridTemplateColumns: 'repeat(var(--cols, 3),minmax(0,1fr))' }}>{items.map((it, i) => <ReviewCard key={i} it={it} w={w} i={i} ctx={ctx} />)}</div>;
      return <Carousel autoplay={p.autoplay} interval={p.interval} arrows={p.arrows !== false} dots={p.dots !== false} gap={p.gap ?? 16} edit={!!e}>{items.map((it, i) => <div key={i} style={{ height: 'auto' }}><ReviewCard it={it} w={w} i={i} ctx={ctx} /></div>)}</Carousel>;
    }
    case 'marquee': {
      const items: any[] = p.items?.length ? p.items : [{ text: 'Your text' }];
      const row = items.map((it, i) => <span key={i} style={{ padding: '0 28px', whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: 28 }}><Txt w={w} path={`items.${i}.text`} v={it.text || ''} ctx={ctx} /><span aria-hidden style={{ opacity: .6 }}>{p.sep ?? '✦'}</span></span>);
      return (
        <div style={{ overflow: 'hidden', width: '100%', fontWeight: 700, fontSize: 'var(--fs, 18px)' }}>
          <div style={{ display: 'flex', width: 'max-content', animation: e ? undefined : `lp-marq ${p.speed || 24}s linear infinite` }}><div style={{ display: 'flex' }}>{row}</div><div style={{ display: 'flex' }} aria-hidden>{row}</div></div>
        </div>
      );
    }
    case 'stockbar': {
      const pct = Math.min(100, Math.max(3, Number(p.percent ?? 70)));
      return (
        <div>
          <Txt as="div" w={w} path="text" v={p.text || ''} ctx={ctx} style={{ fontWeight: 800, marginBottom: 8, fontSize: 'var(--fs, 17px)' }} />
          <div style={{ height: 16, borderRadius: 99, background: 'color-mix(in srgb, var(--lp-muted) 25%, transparent)', overflow: 'hidden' }}>
            <div style={{ width: `${pct}%`, height: '100%', borderRadius: 99, background: 'linear-gradient(90deg,var(--lp-accent),color-mix(in srgb,var(--lp-accent) 60%,#fff))', backgroundSize: '200% 100%', }} />
          </div>
        </div>
      );
    }
    case 'table':
      return (
        <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed', overflowWrap: 'anywhere', fontSize: 'var(--fs, 16px)' }}>
          <tbody>{(p.rows || []).map((r: any, i: number) => (
            <tr key={i} style={{ background: i % 2 === 0 ? 'color-mix(in srgb, var(--lp-accent) 7%, transparent)' : 'transparent' }}>
              <td style={{ padding: '12px 14px', fontWeight: 700, width: '40%', borderBottom: '1px solid color-mix(in srgb, var(--lp-muted) 25%, transparent)' }}><Txt w={w} path={`rows.${i}.a`} v={r.a || ''} ctx={ctx} /></td>
              <td style={{ padding: '12px 14px', borderBottom: '1px solid color-mix(in srgb, var(--lp-muted) 25%, transparent)' }}><Txt w={w} path={`rows.${i}.b`} v={r.b || ''} ctx={ctx} /></td>
            </tr>))}</tbody>
        </table>
      );
    case 'countdown': return <Countdown w={w} ctx={ctx} />;
    case 'spacer': return <div style={{ height: p.h ?? 32 }} aria-hidden />;
    case 'divider': return <hr style={{ border: 0, borderTop: `${p.thickness || 2}px ${p.line || 'solid'} ${tokenColor(p.color || 'muted', t)}`, opacity: .4, margin: 0 }} />;
    case 'compare': return <Compare w={w} product={product} />;
    case 'html': return e ? <div style={{ padding: 20, background: '#0001', borderRadius: 12, textAlign: 'center' }}>Custom HTML block (shown on the live page)</div> : <CustomHtmlFrame html={p.code || ''} />;
    case 'checkout':
      if (e && ctx.checkout) return <div style={{ pointerEvents: 'none' }}>{ctx.checkout(w)}</div>;
      if (e || !ctx.checkout) return <div id="order" style={{ padding: 28, border: '2px dashed #2563eb88', borderRadius: 16, textAlign: 'center', color: t.text, background: t.surface }}><strong>Order form</strong><br /><span style={{ opacity: .7, fontSize: 14 }}>The real order form (name, phone, address, delivery area, coupon, total) appears here on the live page.</span></div>;
      return <>{ctx.checkout(w)}</>;
    default: return null;
  }
}

const TB: CSSProperties = { position: 'absolute', top: -30, right: 0, zIndex: 30, display: 'flex', gap: 2, background: '#2563eb', borderRadius: 6, padding: 2, color: '#fff', fontFamily: 'system-ui', fontSize: 11, alignItems: 'center' };
const TBtn = ({ onClick, children, title }: { onClick?: () => void; children: ReactNode; title: string }) => (
  <button type="button" title={title} aria-label={title} onClick={(e) => { e.stopPropagation(); onClick?.(); }} style={{ background: 'transparent', border: 0, color: '#fff', padding: 4, display: 'flex', cursor: 'pointer' }}>{children}</button>
);
function Toolbar({ id, label, edit, grip }: { id: string; label: string; edit: EditHooks; grip?: boolean }) {
  return (
    <div style={TB} onClick={(e) => e.stopPropagation()}>
      {grip && <span draggable title="Drag to move" onDragStart={(e) => { e.dataTransfer.setData('text/lp', JSON.stringify({ kind: 'move', id })); e.dataTransfer.effectAllowed = 'move'; }} style={{ cursor: 'grab', display: 'flex', padding: 4 }}><GripVertical width={14} height={14} /></span>}
      <span style={{ padding: '0 6px', textTransform: 'capitalize' }}>{label}</span>
      <TBtn title="Move up" onClick={() => edit.onAction(id, 'up')}><ArrowUp width={14} height={14} /></TBtn>
      <TBtn title="Move down" onClick={() => edit.onAction(id, 'down')}><ArrowDown width={14} height={14} /></TBtn>
      <TBtn title="Duplicate" onClick={() => edit.onAction(id, 'dup')}><Copy width={14} height={14} /></TBtn>
      <TBtn title="Delete" onClick={() => edit.onAction(id, 'del')}><Trash2 width={14} height={14} /></TBtn>
    </div>
  );
}

function ColumnView({ col, ctx }: { col: Column; ctx: Ctx }) {
  const sel = ctx.edit?.selected === col.id;
  const colCss = styleCss({ ...col.style, bgImage: col.style.bgImage ? resolveImg(col.style.bgImage, ctx.product) || undefined : undefined }, ctx.theme);
  const [over, setOver] = useState(false);
  const justify = col.valign === 'center' ? 'center' : col.valign === 'end' ? 'flex-end' : 'flex-start';
  return (
    <div className={`lp-col ${sel ? 'lp-sel' : ''} ${fx(col.style)}`} data-anim={col.style.anim} data-lp={ctx.edit ? 'column' : undefined}
      onClick={ctx.edit ? (e) => { e.stopPropagation(); ctx.edit!.onSelect(col.id); } : undefined}
      style={{ gridColumn: `span ${col.span}`, justifyContent: justify, gap: 14, position: 'relative', ...colCss, ...(over ? { outline: '2px dashed #2563eb', outlineOffset: -2 } : {}) }}
      data-id={col.id}
      onDragOver={ctx.edit ? (e) => { e.preventDefault(); setOver(true); } : undefined}
      onDragLeave={ctx.edit ? () => setOver(false) : undefined}
      onDrop={ctx.edit ? (e) => {
        e.preventDefault(); e.stopPropagation(); setOver(false);
        let data: any; try { data = JSON.parse(e.dataTransfer.getData('text/lp')); } catch { return; }
        const kids = Array.from((e.currentTarget as HTMLElement).querySelectorAll(':scope > [data-lp="widget"]')) as HTMLElement[];
        let index = kids.length;
        for (let i = 0; i < kids.length; i++) { const r = kids[i].getBoundingClientRect(); if (e.clientY < r.top + r.height / 2) { index = i; break; } }
        ctx.edit!.onDrop(col.id, index, data);
      } : undefined}>
      {col.widgets.map((w) => <WidgetBox key={w.id} w={w} ctx={ctx} />)}
      {ctx.edit && sel && <Toolbar id={col.id} label="column" edit={ctx.edit} />}
      {ctx.edit && col.widgets.length === 0 && <div style={{ border: '2px dashed #60a5fa88', borderRadius: 10, padding: 18, textAlign: 'center', fontSize: 13, color: '#2563eb' }}>Empty column — add a widget from the left</div>}
    </div>
  );
}

function WidgetBox({ w, ctx }: { w: Widget; ctx: Ctx }) {
  const e = ctx.edit;
  const css = styleCss(ctx.product ? { ...w.style, bgImage: resolveImg(w.style.bgImage, ctx.product) || undefined } : w.style, ctx.theme);
  const inline = w.type === 'button' || w.type === 'badge' || (w.type === 'image' && !!w.style.maxW);
  return (
    <div data-lp={e ? 'widget' : undefined} data-id={w.id} className={`${e?.selected === w.id ? 'lp-sel' : ''} ${fx(w.style)}`} data-anim={w.style.anim}
      onClick={e ? (ev) => { ev.stopPropagation(); e.onSelect(w.id); } : undefined}
      style={{ position: 'relative', ...css, ...(inline ? { display: 'flex', justifyContent: 'var(--jc, center)' } : {}) }}>
      {e && e.selected === w.id && <Toolbar id={w.id} label={w.type.replace('-', ' ')} edit={e} grip />}
      <WidgetView w={w} ctx={ctx} />
    </div>
  );
}

function SectionView({ s, ctx }: { s: Section; ctx: Ctx }) {
  const e = ctx.edit;
  const css = styleCss({ ...s.style, maxW: undefined, bgImage: s.style.bgImage ? resolveImg(s.style.bgImage, ctx.product) || undefined : undefined }, ctx.theme);
  return (
    <section data-lp={e ? 'section' : undefined} data-id={s.id} className={`${e?.selected === s.id ? 'lp-sel' : ''} ${fx(s.style)}`} data-anim={s.style.anim}
      onClick={e ? (ev) => { ev.stopPropagation(); e.onSelect(s.id); } : undefined}
      style={{ position: 'relative', ...css }}>
      {e && e.selected === s.id && <Toolbar id={s.id} label={s.name || 'section'} edit={e} />}
      <div className={`lp-row ${s.reverseM ? 'lp-rev' : ''}`} style={{ maxWidth: s.maxW || undefined, columnGap: `min(${s.gap}px, 6cqw)`, rowGap: Math.min(s.gap, 24) }}>
        {s.columns.map((c) => <ColumnView key={c.id} col={c} ctx={ctx} />)}
      </div>
    </section>
  );
}

/** Draws a page: the same component serves the live page, the editor canvas and the template previews. */
/** Plays a widget's entrance animation again (used by the editor's "Play" button). */
export function replayAnim(id: string) {
  const el = document.querySelector<HTMLElement>(`.lp-root [data-id="${id}"]`);
  if (!el) return;
  el.classList.remove('lp-in'); void el.offsetWidth; el.classList.add('lp-in');
}

export default function Render({ content, product, edit, checkout, width }: RenderProps) {
  const t = content.theme;
  // Components read colours through CSS variables, so a widget, column or section can re-colour everything inside it.
  const vt = useMemo<LandingTheme>(() => ({ ...t, bg: 'var(--lp-bg)', surface: 'var(--lp-surface)', text: 'var(--lp-text)', muted: 'var(--lp-muted)', accent: 'var(--lp-accent)', accentText: 'var(--lp-accentText)', deep: 'var(--lp-deep)' }), [t]);
  const ctx = useMemo<Ctx>(() => ({ theme: vt, product, edit, checkout }), [vt, product, edit, checkout]);
  const rules = useMemo(() => deviceRules(content, vt, !!edit), [content, vt, edit]);
  const vars: Record<string, string> = { '--lp-bg': t.bg, '--lp-surface': t.surface, '--lp-text': t.text, '--lp-muted': t.muted, '--lp-accent': t.accent, '--lp-accentText': t.accentText, '--lp-deep': t.deep };
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = rootRef.current; if (!root) return;
    const targets = Array.from(root.querySelectorAll<HTMLElement>('[data-anim]'));
    if (edit || typeof IntersectionObserver === 'undefined') { targets.forEach((el) => el.classList.add('lp-in')); return; }
    const io = new IntersectionObserver((entries) => entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('lp-in'); io.unobserve(en.target); } }), { threshold: 0.12 });
    targets.forEach((el) => { if (!el.classList.contains('lp-in')) io.observe(el); });
    return () => io.disconnect();
  }, [content, edit]);
  const page = content.pageStyle ? styleCss(content.pageStyle, vt) : {};
  return (
    <div ref={rootRef} className={`lp-root ${edit ? 'lp-edit' : ''}`} style={{ ...vars, background: t.bg, ...page, color: t.text, fontFamily: FONTS[t.font], width: width || '100%', maxWidth: '100%' } as CSSProperties}>
      <style>{CSS}{rules}</style>
      {content.sections.map((s) => <SectionView key={s.id} s={s} ctx={ctx} />)}
    </div>
  );
}
