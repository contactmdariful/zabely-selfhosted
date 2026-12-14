import { uid, type Column, type LandingTheme, type PageContent, type Section, type Style, type Widget, type WidgetType } from './model';

export const wd = (type: WidgetType, props: Record<string, any> = {}, style: Style = {}): Widget => ({ id: uid(), type, props, style });
export const cl = (span: number, widgets: Widget[], style: Style = {}, valign?: Column['valign']): Column => ({ id: uid(), span, widgets, style, valign });
export const sc = (columns: Column[], style: Style = {}, o: Partial<Pick<Section, 'maxW' | 'gap' | 'reverseM' | 'name'>> = {}): Section =>
  ({ id: uid(), columns, style: { padT: 56, padB: 56, padL: 24, padR: 24, ...style }, maxW: 1100, gap: 32, ...o });

export const H = (text: string, style: Style = {}, tag = 'h2') => wd('heading', { text, tag }, { align: 'center', ...style });
export const T = (text: string, style: Style = {}) => wd('text', { text }, { align: 'center', ...style });
export const IMG = (n: number, style: Style = {}, extra: Record<string, any> = {}) => wd('image', { src: `{img${n}}`, alt: '{name}', ...extra }, { radius: 18, ...style });
export const CTA = (text = 'এখনই অর্ডার করুন', extra: Record<string, any> = {}) => wd('button', { text, action: 'order', icon: 'ShoppingBag', ...extra }, { align: 'center' });
export const box = (icon: string, title: string, text: string, extra: Record<string, any> = {}, style: Style = {}) => wd('icon-box', { icon, title, text, ...extra }, { align: extra.layout === 'row' ? 'left' : 'center', ...style });
export const card = (bg = 'surface'): Style => ({ bg, radius: 18, padT: 22, padB: 22, padL: 20, padR: 20, shadow: 1 });

export const REVIEW_ITEMS = [
  { name: 'রুবিনা আক্তার', place: 'ঢাকা', text: 'অর্ডার করার দুই দিনের মধ্যেই পেয়ে গেছি। প্রোডাক্টের মান ছবির মতোই, খুব ভালো লেগেছে।', stars: 5 },
  { name: 'তানভীর হোসেন', place: 'চট্টগ্রাম', text: 'দাম অনুযায়ী অনেক ভালো। প্যাকেজিং সুন্দর ছিল, আবারও নেব ইনশাআল্লাহ।', stars: 5 },
  { name: 'সুমাইয়া ইসলাম', place: 'সিলেট', text: 'বন্ধুকে দেখে অর্ডার করেছি, এখন নিজেই সবাইকে রেকমেন্ড করছি।', stars: 5 },
  { name: 'ফারহান আহমেদ', place: 'রাজশাহী', text: 'ডেলিভারি দ্রুত ছিল, ক্যাশ অন ডেলিভারি হওয়ায় ভরসা পেয়েছি।', stars: 5 },
];

export const TRUST = [
  { icon: 'Truck', text: 'সারা বাংলাদেশে হোম ডেলিভারি' },
  { icon: 'Banknote', text: 'ক্যাশ অন ডেলিভারি, পণ্য দেখে টাকা দিন' },
  { icon: 'ShieldCheck', text: 'পছন্দ না হলে রিটার্ন পলিসি অনুযায়ী ফেরত' },
];

const benefits3 = (items: [string, string, string][], style: Style = {}, layout?: string) =>
  sc(items.map(([i, t, d]) => cl(4, [box(i, t, d, layout ? { layout } : {})], card())), style, { gap: 20 });

const reviews = (bg?: string, title = 'আমাদের কাস্টমাররা যা বলছেন') => sc([cl(12, [
  H(title, {}, 'h2'),
  wd('reviews', { layout: 'slider', autoplay: true, interval: 5, arrows: true, dots: true, items: REVIEW_ITEMS.map((r) => ({ ...r, photo: '', image: '' })) }, { cols: 3, m: { cols: 1 } }),
])], bg ? { bg } : {}, { gap: 20 });

const faq = (extra: [string, string][] = []) => sc([cl(12, [
  H('সচরাচর জিজ্ঞাসা'),
  wd('faq', { items: [
    ['ডেলিভারি কতদিনে পাব?', 'ঢাকার ভেতরে সাধারণত ১-২ দিন, ঢাকার বাইরে ২-৪ দিনের মধ্যে ডেলিভারি দেওয়া হয়।'],
    ['কীভাবে টাকা দেব?', 'ক্যাশ অন ডেলিভারি, অর্থাৎ পণ্য হাতে পেয়ে ডেলিভারি ম্যানকে টাকা দেবেন। আগে কোনো টাকা দিতে হবে না।'],
    ['পছন্দ না হলে কী করব?', 'আমাদের রিটার্ন পলিসি অনুযায়ী পণ্য ফেরত বা পরিবর্তন করা যাবে। কোনো সমস্যা হলে কল করুন।'],
    ...extra,
  ].map(([q, a]) => ({ q, a })) }),
])], {}, { maxW: 760 });

export const orderSection = (title = 'অর্ডার করতে নিচের ফর্মটি পূরণ করুন', style: Style = {}, sub = 'কোনো অগ্রিম টাকা লাগবে না। পণ্য হাতে পেয়ে টাকা দিন।') => sc([cl(12, [
  H(title, { size: 32 }),
  T(sub, { opacity: undefined } as Style),
  wd('price', {}, { align: 'center', marT: 4, marB: 8 }),
  wd('checkout', {}),
  wd('icon-list', { items: TRUST, icon: 'CheckCircle2' }, { marT: 12 }),
])], { padT: 64, padB: 72, ...style }, { maxW: 680 });

export const footer = () => sc([cl(12, [wd('text', { text: '© {name} · সর্বস্বত্ব সংরক্ষিত' }, { align: 'center', size: 13, color: 'muted' })])], { padT: 20, padB: 90 });

export const heroSplit = (o: { badge?: string; title: string; text: string; img?: number; flip?: boolean; style?: Style; titleStyle?: Style }) => sc([
  cl(7, [
    ...(o.badge ? [wd('badge', { text: o.badge, icon: 'Sparkles' })] : []),
    wd('heading', { text: o.title, tag: 'h1' }, { align: 'left', ...o.titleStyle }),
    wd('text', { text: o.text }, { align: 'left', color: 'muted' }),
    wd('price', {}, { align: 'left' }),
    wd('button', { text: 'এখনই অর্ডার করুন', action: 'order', icon: 'ShoppingBag' }, { align: 'left' }),
    wd('icon-list', { items: TRUST.slice(0, 2), icon: 'CheckCircle2' }, { marT: 6 }),
  ], {}, 'center'),
  cl(5, [IMG(o.img ?? 0, { shadow: 2 }, { ratio: '1/1', eager: true })], {}, 'center'),
], { padT: 40, padB: 48, ...o.style }, { reverseM: !!o.flip, name: 'Hero' });

const heroCenter = (o: { title: string; text: string; badge?: string; style?: Style }) => sc([cl(12, [
  ...(o.badge ? [wd('badge', { text: o.badge, icon: 'Flame' }, { align: 'center' })] : []),
  wd('heading', { text: o.title, tag: 'h1' }, { align: 'center' }),
  wd('text', { text: o.text }, { align: 'center', color: 'muted', maxW: 640 }),
  IMG(0, { maxW: 560, shadow: 2 }, { ratio: '1/1', eager: true }),
  wd('price', {}, { align: 'center' }),
  CTA(),
])], { padT: 44, padB: 56, ...o.style }, { maxW: 820, name: 'Hero' });

const heroCover = (o: { title: string; text: string; badge?: string; overlay?: number; style?: Style }) => sc([cl(12, [
  ...(o.badge ? [wd('badge', { text: o.badge, icon: 'Crown' }, { align: 'center' })] : []),
  wd('heading', { text: o.title, tag: 'h1' }, { align: 'center', color: 'white' }),
  wd('text', { text: o.text }, { align: 'center', color: 'white', maxW: 600 }),
  wd('price', {}, { align: 'center', color: 'white' }),
  CTA(),
], {}, 'center')], { bgImage: '{img0}', overlay: o.overlay ?? 55, minH: 560, padT: 90, padB: 90, ...o.style }, { maxW: 760, name: 'Hero' });

const heroVideo = (o: { title: string; text: string; style?: Style }) => sc([cl(12, [
  wd('heading', { text: o.title, tag: 'h1' }, { align: 'center' }),
  wd('text', { text: o.text }, { align: 'center', color: 'muted' }),
  wd('video', { url: '' }),
  wd('price', {}, { align: 'center' }),
  CTA(),
])], { padT: 40, padB: 56, ...o.style }, { maxW: 860, name: 'Hero' });

const gallery = (cols = 3, title = 'আরও কাছ থেকে দেখুন', style: Style = {}) => sc([cl(12, [H(title), wd('gallery', { images: ['{img0}', '{img1}', '{img2}'], ratio: '1/1' }, { cols })])], style);

const t = (x: Partial<LandingTheme>, base: LandingTheme): LandingTheme => ({ ...base, ...x });
const LIGHT: LandingTheme = { bg: '#ffffff', surface: '#f6f7f9', text: '#111827', muted: '#4b5563', accent: '#16a34a', accentText: '#ffffff', deep: '#14532d', font: 'hind', radius: 14 };

export interface Template { key: string; name: string; description: string; theme: LandingTheme; build: () => Section[] }

const ASSET = '/lp-assets/';
const enPrice = (sec: Section): Section => { sec.columns.forEach((c) => c.widgets.forEach((w) => { if (w.type === 'price') w.props.en = true; })); return sec; };
const IVORY = '#fbf8f3';

/** Zabely LuxeSteel: the supplied HTML design (navy + orange). The order form is the shop's own. */
function luxesteelSections(): Section[] {
  const up = (n: number): Style => ({ anim: 'up', animDelay: n });
  const kicker = (text: string) => wd('text', { text }, { align: 'center', size: 15, weight: 700, color: '#df6414' });
  const h2 = (text: string) => wd('heading', { text, tag: 'h2', fluid: { d: [31, 3.4, 43], m: [28, 7.6, 30] } }, { align: 'center', weight: 700, lineHeight: 1.2, color: 'deep' });
  const lead = (text: string) => wd('text', { text }, { align: 'center', size: 18, lineHeight: 1.65, color: 'muted', m: { size: 16 } });
  const header = (k: string, t: string, l: string) => cl(12, [kicker(k), h2(t), lead(l)], { maxW: 680, marB: 14, anim: 'up' });
  return [
    // Hero: blurred photo backdrop, copy left, framed product photo right
    sc([
      cl(7, [
        wd('text', { text: 'ZABELY LUXESTEEL', eyebrow: true }, { align: 'left', size: 15, weight: 700, letterSpacing: 0.6, m: { align: 'center', size: 13 }, ...up(0.05) }),
        wd('heading', { text: 'জুতার অগোছালো স্তূপ নয়,', tag: 'h1', fluid: { d: [38, 3.55, 49], t: [34, 4.1, 42], m: [28, 8.3, 46] } }, { align: 'left', weight: 700, lineHeight: 1.12, letterSpacing: -2.2, color: 'deep', t: { letterSpacing: -1.8 }, m: { align: 'center', letterSpacing: -1.6, lineHeight: 1.16 }, ...up(0.13) }),
        wd('heading', { text: 'ঘরে ফিরুক পরিপাটি সৌন্দর্য!', tag: 'h2', fluid: { d: [30, 2.77, 38], t: [26, 3.2, 33], m: [24, 6.6, 32] } }, { align: 'left', weight: 700, lineHeight: 1.22, letterSpacing: -1.7, color: 'accent', marT: -8, t: { letterSpacing: -1.4 }, m: { align: 'center', letterSpacing: -1.2, marT: -4 }, ...up(0.17) }),
        wd('text', { text: 'আপনার পরিবারের জুতা গুছিয়ে রাখার জন্য মজবুত ও স্টাইলিশ Stainless Steel Shoe Rack। একবার কিনুন, দীর্ঘদিন ব্যবহার করুন।' }, { align: 'left', size: 19, lineHeight: 1.72, color: 'muted', maxW: 490, marB: 10, t: { size: 17 }, m: { align: 'center', size: 16, lineHeight: 1.62, maxW: 430 }, ...up(0.21) }),
        wd('pricetiles', { variant: 'panel', regLabel: 'নিয়মিত মূল্য', offerLabel: 'অফার মূল্য' }, { align: 'left', maxW: 490, marB: 8, m: { align: 'center', maxW: 430 }, ...up(0.29) }),
        wd('button', { text: 'এখনই অর্ডার করুন', action: 'order', icon: 'ArrowRight', iconRight: true, pill: true, note: 'সুন্দর ও পরিপাটি ঘরের সহজ সমাধান' }, { align: 'left', size: 19, m: { align: 'center', size: 18 }, ...up(0.37) }),
      ], {}, 'center'),
      cl(5, [wd('image', { src: `${ASSET}luxesteel-product.webp`, alt: 'Zabely LuxeSteel four-layer stainless steel shoe rack', frame: true, fit: 'cover', orbit: true, caption: 'পরিপাটি জুতা, গোছানো ঘর', eager: true, hint: 'Product photo · about 900×900 px · a clean photo on a light background works best (switch Fit to "contain" for a cut-out photo)' }, { anim: 'up', animDelay: 0.15 })], {}, 'center'),
    ], { bg: IVORY, bgImage: `${ASSET}luxesteel-problem.webp`, bgBlur: 13, gradA: 'rgba(251,248,243,.94)', gradB: 'rgba(251,248,243,.77)', gradAngle: 90, padT: 54, padB: 72, padL: 24, padR: 24, m: { padT: 34, padB: 48, padL: 17, padR: 17 } }, { name: 'Hero (backdrop: wide photo of an entryway with scattered shoes)', maxW: 1180, gap: 38 }),

    // Problem → solution: two photo cards with a label over the photo
    sc([
      header('সমস্যা থেকে সমাধান', 'দরজার পাশে জুতার অগোছালো অবস্থা?', 'প্রতিদিনের জুতাগুলো রাখুন এক জায়গায়, ঘর থাকুক পরিপাটি।'),
      cl(12, [wd('cards', {
        variant: 'overlay', minH: 300, mobMinH: 235, titleSize: 23, mobTitleSize: 20, gap: 24,
        items: [
          { image: `${ASSET}luxesteel-problem.webp`, alt: 'দরজার সামনে অগোছালো জুতা', title: 'দরজার সামনে জুতার অগোছালো স্তূপ', tint: 'rgba(13,27,45,.72)' },
          { image: `${ASSET}luxesteel-solution.webp`, alt: 'গোছানো জুতার র‍্যাক', title: 'Zabely LuxeSteel — জুতা রাখুন গুছিয়ে', tint: 'rgba(16,38,74,.62)' },
        ],
      }, { cols: 2, m: { cols: 1 } })], { anim: 'up' }),
    ], { bg: IVORY, padT: 76, padB: 76, padL: 24, padR: 24, m: { padT: 54, padB: 54, padL: 17, padR: 17 } }, { name: 'Problem → solution (photos 900×650 px)', maxW: 1180, gap: 24 }),

    // Quality
    sc([
      header('পণ্যের মান ও গুণগত দিক', 'প্রতিদিনের ব্যবহারে ভরসার গঠন', 'পণ্যের নির্দিষ্ট উপাদান ও নির্মাণের তথ্য এক নজরে।'),
      cl(12, [wd('cards', {
        variant: 'info', titleSize: 21, mobTitleSize: 18, textSize: 16, mobTextSize: 14, gap: 16,
        items: [
          { kicker: '01 / MATERIAL', title: 'SS 201 Stainless Steel', text: 'স্টেইনলেস স্টিলের তৈরি ফ্রেম ও লেয়ার।' },
          { kicker: '02 / PIPE', title: '০.৮ মিমি পাইপ', text: 'নির্দিষ্ট পাইপের পুরুত্বের তথ্য।' },
          { kicker: '03 / DESIGN', title: '৪টি ব্যবহারযোগ্য লেয়ার', text: 'পরিবারের জুতা গুছিয়ে রাখার সুবিধা।' },
          { kicker: '04 / TEST', title: 'প্রতিটি লেয়ারের Load Test', text: 'প্রতিটি লেয়ার আলাদাভাবে Load Test করা হয়েছে।' },
        ],
      }, { cols: 4, t: { cols: 2 }, m: { cols: 2 } })], { anim: 'up' }),
    ], { bg: '#ffffff', padT: 76, padB: 76, padL: 24, padR: 24, m: { padT: 54, padB: 54, padL: 17, padR: 17 } }, { name: 'Quality facts', maxW: 1180, gap: 24 }),

    // Offer banner
    sc([cl(12, [wd('pricetiles', { variant: 'offer', title: 'ঘর রাখুন আরও পরিপাটি', sub: 'Zabely LuxeSteel 4-Layer Stainless Steel Shoe Rack', regLabel: 'নিয়মিত মূল্য', btnText: 'এখনই অর্ডার করুন' }, { anim: 'up' })])],
      { bg: '#ffffff', padT: 30, padB: 88, padL: 24, padR: 24, m: { padT: 12, padB: 58, padL: 17, padR: 17 } }, { name: 'Offer banner', maxW: 1180 }),

    // The order form is the shop's own system
    enPrice(orderSection('অর্ডার করতে নিচের তথ্য দিন', { bg: IVORY })), footer(),
  ];
}

export const TEMPLATES: Template[] = [
  { key: 'classic', name: 'Clean Classic', description: 'Bright, trustworthy layout for any product. Split hero, benefits, gallery, reviews.',
    theme: LIGHT,
    build: () => [
      heroSplit({ badge: 'সীমিত সময়ের অফার', title: '{name} — আপনার প্রতিদিনের সেরা সঙ্গী', text: 'সেরা মান, সুন্দর ডিজাইন আর সাশ্রয়ী দাম। এখনই অর্ডার করুন, ঘরে বসেই পেয়ে যান।' }),
      benefits3([['BadgeCheck', 'সেরা মান', 'প্রতিটি পণ্য যাচাই করে পাঠানো হয়।'], ['Truck', 'দ্রুত ডেলিভারি', 'সারা বাংলাদেশে হোম ডেলিভারি।'], ['Banknote', 'ক্যাশ অন ডেলিভারি', 'পণ্য হাতে পেয়ে টাকা দিন।']]),
      gallery(3), reviews('surface'), faq(), orderSection(), footer()] },
  { key: 'video', name: 'Video First', description: 'A big video up top, then benefits. Best when you have a demo or unboxing clip.',
    theme: t({ bg: '#0b1220', surface: '#121b2e', text: '#f1f5f9', muted: '#94a3b8', accent: '#38bdf8', accentText: '#04121f', deep: '#0c4a6e', dark: true, radius: 16 }, LIGHT),
    build: () => [
      heroVideo({ title: 'দেখুন {name} কীভাবে কাজ করে', text: 'ভিডিওটি দেখুন, তারপর সিদ্ধান্ত নিন। অর্ডার করতে নিচে স্ক্রল করুন।' }),
      sc([cl(12, [H('কেন নেবেন?'), wd('icon-list', { items: [{ text: 'সহজে ব্যবহার করা যায়, কোনো ঝামেলা নেই' }, { text: 'টেকসই ও মজবুত, অনেকদিন চলে' }, { text: 'দামে সাশ্রয়ী, মানে সেরা' }, { text: 'ক্যাশ অন ডেলিভারি সুবিধা' }], icon: 'CheckCircle2' })])], {}, { maxW: 680 }),
      gallery(3, 'ছবিতে দেখুন'), reviews('surface'), faq(), orderSection(), footer()] },
  { key: 'lookbook', name: 'Lookbook', description: 'Elegant serif style with large photos. Great for fashion, bags, accessories.',
    theme: t({ bg: '#faf7f2', surface: '#ffffff', text: '#2a2118', muted: '#6b5d4d', accent: '#9a6b3f', accentText: '#ffffff', deep: '#3b2a1a', font: 'serif', radius: 4 }, LIGHT),
    build: () => [
      heroSplit({ title: '{name}', text: 'ভালো রুচির মানুষের জন্য বিশেষ সংগ্রহ। সরল ডিজাইন, নিখুঁত কারুকাজ।', flip: true, titleStyle: { letterSpacing: 1 } }),
      sc([cl(6, [IMG(1, { radius: 4 }, { ratio: '4/5' })]), cl(6, [H('নিখুঁত খুঁটিনাটি', { align: 'left' }), T('প্রতিটি সেলাই, প্রতিটি ফিনিশিং যত্ন নিয়ে করা। হাতে নিলেই পার্থক্য বুঝবেন।', { align: 'left', color: 'muted' }), CTA('অর্ডার করুন', {})], {}, 'center')]),
      sc([cl(4, [IMG(2, { radius: 4 }, { ratio: '3/4' })]), cl(4, [IMG(0, { radius: 4 }, { ratio: '3/4' })]), cl(4, [IMG(1, { radius: 4 }, { ratio: '3/4' })])], { padT: 8 }, { gap: 14 }),
      reviews(), faq(), orderSection('আপনার কালেকশনে যোগ করুন'), footer()] },
  { key: 'dark', name: 'Midnight Premium', description: 'Dark, luxurious look with a full-bleed cover image and gold accents.',
    theme: t({ bg: '#0a0a0a', surface: '#17140f', text: '#f5efe0', muted: '#b8ad94', accent: '#d4a63a', accentText: '#1a1405', deep: '#2b2108', dark: true, radius: 6 }, LIGHT),
    build: () => [
      heroCover({ badge: 'প্রিমিয়াম কালেকশন', title: '{name}', text: 'যারা সেরাটাই চান, তাদের জন্য।', overlay: 62 }),
      sc([cl(4, [box('Gem', 'প্রিমিয়াম মান', 'সেরা উপাদানে তৈরি।', {}, {})], card()), cl(4, [box('Award', 'নিশ্চিত গুণমান', 'কড়া কোয়ালিটি চেকের পর পাঠানো।')], card()), cl(4, [box('Gift', 'গিফট রেডি', 'সুন্দর প্যাকেজিংয়ে পাবেন।')], card())], {}, { gap: 20 }),
      gallery(3, 'বিস্তারিত'), reviews('surface'), faq(), orderSection('এখনই আপনার করে নিন'), footer()] },
  { key: 'routine', name: 'Easy Steps', description: 'Numbered how-to-use steps. Good for skin care, health and household products.',
    theme: t({ bg: '#fff7f9', surface: '#ffffff', text: '#3a1c28', muted: '#7a5565', accent: '#d9467a', accentText: '#ffffff', deep: '#8a1f48', radius: 22 }, LIGHT),
    build: () => [
      heroCenter({ badge: 'নতুন', title: 'সহজ রুটিনে {name}', text: 'প্রতিদিন মাত্র কয়েক মিনিট, ফলাফল নিজেই দেখুন।' }),
      sc([cl(12, [H('ব্যবহারের নিয়ম')]), ...[['১', 'প্যাকেট খুলুন', 'নির্দেশনা দেখে নিন।'], ['২', 'ব্যবহার করুন', 'প্রতিদিন নিয়ম মেনে ব্যবহার করুন।'], ['৩', 'ফলাফল দেখুন', 'কয়েকদিনেই পার্থক্য বুঝবেন।']].map(([n, a, b]) => cl(4, [wd('heading', { text: n, tag: 'h2' }, { align: 'center', color: 'accent', size: 56 }), box('Sparkles', a, b, {}, { align: 'center' })], card()))], {}, { gap: 18 }),
      sc([cl(6, [IMG(1, {}, { ratio: '1/1' })]), cl(6, [H('কেন {name}?', { align: 'left' }), wd('icon-list', { items: [{ text: 'সহজ ব্যবহার' }, { text: 'নিরাপদ উপাদান' }, { text: 'সাশ্রয়ী দাম' }, { text: 'ঘরে বসে ডেলিভারি' }], icon: 'Heart' })], {}, 'center')]),
      reviews('surface'), faq(), orderSection(), footer()] },
  { key: 'combo', name: 'Flash Offer', description: 'Loud, urgent sale page with countdown and big price. For discounts and combos.',
    theme: t({ bg: '#fff8e1', surface: '#ffffff', text: '#1f1300', muted: '#5b4a1d', accent: '#e11d1d', accentText: '#ffffff', deep: '#7a0a0a', radius: 12 }, LIGHT),
    build: () => [
      sc([cl(12, [wd('badge', { text: 'আজই শেষ হচ্ছে অফার!', icon: 'Flame' }, { align: 'center' }), wd('countdown', { hours: 12 }, { align: 'center' })])], { bg: 'deep', padT: 18, padB: 18, color: 'white' }, { name: 'Offer bar' }),
      heroSplit({ title: 'ফ্ল্যাশ সেল! {name} এখন মাত্র {price}', text: 'নিয়মিত দাম {compare}। অফার শেষ হওয়ার আগেই অর্ডার করুন।', style: {}, titleStyle: { color: 'accent' } }),
      benefits3([['Percent', 'বিশাল ছাড়', 'সীমিত সময়ের জন্য বিশেষ দাম।'], ['Truck', 'দ্রুত ডেলিভারি', 'অর্ডারের পর দ্রুত পাঠানো হয়।'], ['RefreshCcw', 'সহজ রিটার্ন', 'সমস্যা হলে পরিবর্তনের সুযোগ।']]),
      sc([cl(12, [H('স্টক সীমিত, দেরি করবেন না'), CTA('অফারটি লুফে নিন')])], { bg: 'accent', color: 'white' }),
      reviews(), faq(), orderSection('অফার ধরতে এখনই অর্ডার করুন', { bg: 'surface' }), footer()] },
  { key: 'gift', name: 'Gift Box', description: 'Warm, giftable style with soft purple tones. For gifts, toys, decor.',
    theme: t({ bg: '#faf5ff', surface: '#ffffff', text: '#2e1065', muted: '#6b4f9c', accent: '#8b5cf6', accentText: '#ffffff', deep: '#4c1d95', radius: 24 }, LIGHT),
    build: () => [
      heroCenter({ badge: 'উপহারের জন্য সেরা', title: 'প্রিয়জনকে দিন {name}', text: 'ছোট একটি উপহার, বড় একটি হাসি। সুন্দর প্যাকেজিংসহ।' }),
      sc([cl(4, [box('Gift', 'সুন্দর প্যাকেজিং', 'উপহার দেওয়ার জন্য একদম তৈরি।')], card()), cl(4, [box('Heart', 'ভালোবাসার ছোঁয়া', 'প্রিয়জনের মুখে হাসি ফোটান।')], card()), cl(4, [box('Truck', 'সরাসরি ঠিকানায়', 'আপনার প্রিয়জনের ঠিকানায় পাঠান।')], card())], {}, { gap: 20 }),
      gallery(3, 'ছবিতে দেখুন'), reviews('surface'), faq([['অন্য ঠিকানায় পাঠানো যাবে?', 'জি, অর্ডারের সময় প্রাপকের নাম ও ঠিকানা দিলেই হবে।']]), orderSection('উপহারটি অর্ডার করুন'), footer()] },
  { key: 'village', name: 'Natural & Organic', description: 'Earthy greens with a serif headline. For food, herbal and natural products.',
    theme: t({ bg: '#f6f4ea', surface: '#ffffff', text: '#23311c', muted: '#556346', accent: '#4d7c0f', accentText: '#ffffff', deep: '#365314', font: 'serif', radius: 18 }, LIGHT),
    build: () => [
      heroSplit({ badge: '১০০% প্রাকৃতিক', title: 'খাঁটি {name}, সরাসরি উৎস থেকে', text: 'কোনো ভেজাল নেই, কোনো কেমিক্যাল নেই। যা খাঁটি, তাই আপনার ঘরে।', flip: true }),
      sc([cl(3, [box('Leaf', 'প্রাকৃতিক', 'কোনো কেমিক্যাল নেই।')], card()), cl(3, [box('Sprout', 'সরাসরি উৎস', 'কৃষক থেকে আপনার ঘরে।')], card()), cl(3, [box('ShieldCheck', 'ভেজালমুক্ত', 'গুণমান নিশ্চিত।')], card()), cl(3, [box('Truck', 'হোম ডেলিভারি', 'সারা দেশে।')], card())], {}, { gap: 16 }),
      sc([cl(6, [IMG(1, {}, { ratio: '4/3' })]), cl(6, [H('আমাদের কথা', { align: 'left' }), T('আমরা বিশ্বাস করি, ভালো খাবার মানেই সুস্থ জীবন। তাই বেছে বেছে সেরা জিনিসটাই পাঠাই।', { align: 'left', color: 'muted' }), CTA('অর্ডার করুন')], {}, 'center')]),
      reviews('surface'), faq(), orderSection(), footer()] },
  { key: 'beforeafter', name: 'Before & After', description: 'Interactive before/after slider that proves the result. Great for results-driven products.',
    theme: t({ bg: '#f0fdfa', surface: '#ffffff', text: '#042f2e', muted: '#3f6663', accent: '#0d9488', accentText: '#ffffff', deep: '#115e59', radius: 16 }, LIGHT),
    build: () => [
      heroCenter({ badge: 'প্রমাণিত ফলাফল', title: 'ফলাফলই বলে দেবে — {name}', text: 'স্লাইডারটি টেনে নিজেই দেখুন পার্থক্য।' }),
      sc([cl(12, [H('আগে ও পরে'), wd('compare', { before: '{img1}', after: '{img0}', labelBefore: 'আগে', labelAfter: 'পরে', ratio: '4/3' }, { maxW: 640 }), CTA()])], { bg: 'surface' }, { maxW: 760 }),
      benefits3([['Zap', 'দ্রুত ফল', 'অল্প সময়েই পার্থক্য।'], ['ShieldCheck', 'নিরাপদ', 'নিরাপদ উপাদানে তৈরি।'], ['ThumbsUp', 'সন্তুষ্ট কাস্টমার', 'হাজারো মানুষের পছন্দ।']]),
      reviews('surface'), faq(), orderSection(), footer()] },
  { key: 'features', name: 'Spec Sheet', description: 'Feature-grid layout with icons and a clear checklist. For gadgets and tools.',
    theme: t({ bg: '#f8fafc', surface: '#ffffff', text: '#0f172a', muted: '#475569', accent: '#2563eb', accentText: '#ffffff', deep: '#1e3a8a', font: 'sans', radius: 12 }, LIGHT),
    build: () => [
      heroSplit({ badge: 'নতুন মডেল', title: '{name}: যা যা পাচ্ছেন', text: 'আধুনিক ফিচার, মজবুত গঠন আর নির্ভরযোগ্য পারফরম্যান্স।' }),
      sc([cl(12, [H('মূল ফিচারসমূহ')]), ...[['Zap', 'দ্রুত পারফরম্যান্স'], ['Battery', 'দীর্ঘস্থায়ী'], ['Shield', 'মজবুত গঠন'], ['Wrench', 'সহজ ব্যবহার'], ['Award', 'নিশ্চিত মান'], ['Package', 'সম্পূর্ণ প্যাকেজ']].map(([i, ti]) => cl(4, [box(i, ti, 'এখানে এই ফিচারের সংক্ষিপ্ত বিবরণ লিখুন।', { layout: 'row' })], card()))], {}, { gap: 16 }),
      sc([cl(6, [IMG(1, {}, { ratio: '1/1' })]), cl(6, [H('বক্সে যা থাকছে', { align: 'left' }), wd('icon-list', { items: [{ text: '১টি {name}' }, { text: 'ইউজার গাইড' }, { text: 'ওয়ারেন্টি কার্ড' }], icon: 'Check' }), CTA()], {}, 'center')]),
      reviews('surface'), faq(), orderSection(), footer()] },
  { key: 'luxesteel', name: 'Zabely LuxeSteel', description: 'Navy and orange product page: blurred hero with price panel and framed photo, problem → solution photo cards, four quality facts, offer banner, then your order form. Every colour comes from the theme.',
    theme: t({ bg: '#ffffff', surface: '#ffffff', text: '#1c2b40', muted: '#687487', accent: '#F47721', accentText: '#ffffff', deep: '#10264A', font: 'hind', radius: 22 }, LIGHT),
    build: luxesteelSections },
];

export const BLANK_TEMPLATE: Template = { key: 'blank', name: 'Blank', description: 'Start from an empty page with just the order form.', theme: LIGHT, build: () => [orderSection(), footer()] };

export function contentFromTemplate(key: string): PageContent {
  const tpl = [...TEMPLATES, BLANK_TEMPLATE].find((x) => x.key === key) ?? TEMPLATES[0];
  return { v: 2, theme: JSON.parse(JSON.stringify(tpl.theme)), sections: tpl.build() };
}

/** What each insertable widget starts with. */
export function newWidget(type: WidgetType): Widget {
  switch (type) {
    case 'heading': return wd('heading', { text: 'Your heading', tag: 'h2' }, { align: 'center' });
    case 'text': return wd('text', { text: 'Write your text here. Use **double stars** for bold.' }, {});
    case 'image': return wd('image', { src: '{img0}', alt: '' }, { radius: 12 });
    case 'video': return wd('video', { url: '' });
    case 'button': return wd('button', { text: 'অর্ডার করুন', action: 'order', icon: 'ShoppingBag' }, { align: 'center' });
    case 'icon-box': return box('Star', 'Feature title', 'Short description of this feature.', {}, { align: 'center' });
    case 'icon-list': return wd('icon-list', { items: [{ text: 'First point' }, { text: 'Second point' }, { text: 'Third point' }], icon: 'CheckCircle2' });
    case 'gallery': return wd('gallery', { images: ['{img0}', '{img1}', '{img2}'] }, { cols: 3, ratio: '1/1' });
    case 'review': return wd('review', { name: 'Customer name', place: 'Dhaka', text: 'What the customer said.', stars: 5 });
    case 'faq': return wd('faq', { items: [{ q: 'Question?', a: 'Answer.' }] });
    case 'price': return wd('price', {}, { align: 'center' });
    case 'countdown': return wd('countdown', { hours: 24 }, { align: 'center' });
    case 'badge': return wd('badge', { text: 'New', icon: 'Sparkles' }, { align: 'center' });
    case 'spacer': return wd('spacer', { h: 32 });
    case 'divider': return wd('divider', {});
    case 'compare': return wd('compare', { before: '{img1}', after: '{img0}', labelBefore: 'আগে', labelAfter: 'পরে' });
    case 'checkout': return wd('checkout', {});
    case 'slider': return wd('slider', { items: ['{img0}', '{img1}', '{img2}', '{img0}'].map((image) => ({ image, caption: '' })), autoplay: true, interval: 4, arrows: true, dots: true, gap: 12 }, { cols: 3, ratio: '1/1', m: { cols: 1 } });
    case 'reviews': return wd('reviews', { layout: 'slider', autoplay: false, arrows: true, dots: true, items: REVIEW_ITEMS.map((r) => ({ ...r, photo: '', image: '' })) }, { cols: 3, ratio: '4/3', m: { cols: 1 } });
    case 'marquee': return wd('marquee', { items: [{ text: 'ফ্রি ডেলিভারি' }, { text: 'ক্যাশ অন ডেলিভারি' }, { text: '৭ দিনের রিটার্ন' }], speed: 24 }, { size: 18, bg: 'accent', color: 'accentText', padT: 12, padB: 12 });
    case 'stockbar': return wd('stockbar', { text: 'তাড়াতাড়ি করুন! মাত্র ১২টি বাকি আছে', percent: 22 });
    case 'table': return wd('table', { rows: [{ a: 'উপাদান', b: 'প্রিমিয়াম' }, { a: 'ওজন', b: '৫০০ গ্রাম' }, { a: 'ওয়ারেন্টি', b: '৬ মাস' }] });
    case 'pricetiles': return wd('pricetiles', { variant: 'strip', showDelivery: true }, { align: 'center', maxW: 520 });
    case 'cards': return wd('cards', { dir: 'row', mobDir: 'row', items: [{ image: '{img0}', title: 'Card title', text: 'Short description.' }, { image: '{img1}', title: 'Card title', text: 'Short description.' }] }, { cols: 2, m: { cols: 1 } });
    case 'html': return wd('html', { code: '<p style="text-align:center">Custom HTML</p>' });
  }
}
export const newSection = (spans: number[] = [12]): Section => sc(spans.map((s) => cl(s, [])), {}, {});
