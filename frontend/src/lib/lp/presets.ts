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
/** An image slot: the hint tells the editor which size to upload. */
const slot = (src: string, alt: string, hint: string, ratio: string, style: Style = {}, extra: Record<string, any> = {}) => wd('image', { src, alt, hint, ratio, ...extra }, { radius: 20, ...style });
const orangeText: Style = { textGrad: true, gradA: '#ff8a1f', gradB: '#e8450a', gradAngle: 90 };
const shead = (text: string, style: Style = {}) => wd('heading', { text, tag: 'h2', fluid: { d: [26, 3.1, 44], t: [24, 4.6, 38], m: [21, 6.4, 34] } }, { align: 'center', weight: 800, font: 'display', lineHeight: 1.15, ...style });
const underline = () => wd('divider', { swoosh: true }, { marT: -4, marB: 6 });

const enPrice = (sec: Section): Section => { sec.columns.forEach((c) => c.widgets.forEach((w) => { if (w.type === 'price') w.props.en = true; if (w.type === 'heading') { w.style.font = 'display'; w.props.fluid = { d: [24, 2.7, 38], m: [21, 6.4, 30] }; } })); return sec; };

/** Zabely LuxeSteel page: matches the supplied UI design (desktop + mobile). The order form is the shop's own. */
function showcaseSections(): Section[] {
  const rv = (n: string, place: string, text: string, k: number) => ({ name: n, place, text, stars: 5, image: `${ASSET}luxesteel-r${k}.webp`, photo: '' });
  return [
    // Hero: text left, photo right (full bleed); on phones text first, photo below
    sc([
      cl(6, [
        wd('heading', { text: 'জুতার অগোছালো স্তূপ নয়,', tag: 'h1', fluid: { d: [24, 3.3, 50], t: [24, 5.2, 46], m: [20, 6.2, 36] } }, { align: 'left', weight: 800, font: 'display', lineHeight: 1.12, color: 'text', t: { align: 'center' }, m: { align: 'center' } }),
        wd('heading', { text: 'ঘরে ফিরুক পরিপাটি সৌন্দর্য!', tag: 'h2', fluid: { d: [26, 3.6, 54], t: [26, 5.7, 50], m: [22, 6.9, 40] } }, { align: 'left', weight: 800, font: 'display', lineHeight: 1.12, marB: 4, ...orangeText, t: { align: 'center' }, m: { align: 'center' } }),
        wd('text', { text: 'আপনার পরিবারের জুতা রাখার জন্য মজবুত ও স্টাইলিশ ৪ লেয়ারের স্টেইনলেস স্টিলের শু র‍্যাক।', fluid: { d: [16, 1.55, 21], t: [16, 2.5, 21], m: [15, 4.1, 19] } }, { align: 'left', lineHeight: 1.6, t: { align: 'center' }, m: { align: 'center' } }),
        wd('pricetiles', { variant: 'strip', showDelivery: true }, { align: 'left', maxW: 540, marT: 8, t: { align: 'center', maxW: 600 }, m: { align: 'center', maxW: 600 } }),
        wd('button', { text: 'এখনই অর্ডার করুন', action: 'order', icon: 'ArrowRight', iconRight: true, pill: true }, { align: 'left', marT: 10, size: 21, font: 'display', t: { align: 'center' }, m: { align: 'center', size: 20 } }),
      ], { padL: 56, padR: 20, padT: 48, padB: 48, t: { span: 12, padL: 40, padR: 40, padT: 36, padB: 28 }, m: { padL: 18, padR: 18, padT: 26, padB: 20 } }, 'center'),
      cl(6, [slot(`${ASSET}luxesteel-hero.webp`, '{name}', 'Hero photo · 7:6 landscape · 1400×1200 px (the left edge should fade into a light wall)', '7/6', { radius: 0, shadow: 0 }, { eager: true })], { t: { span: 12 } }),
    ], { padT: 0, padB: 0, padL: 0, padR: 0, gradA: '#fffaf6', gradB: '#f3e7de', gradAngle: 100 }, { name: 'Hero (photo 1400×1200)', maxW: 0, gap: 0 }),

    // Problem → solution: two photo cards with an arrow between them
    sc([cl(12, [
      wd('cards', {
        dir: 'row', mobDir: 'row', connector: true, imgW: 42, titleSize: 30, mobTitleSize: 20, textSize: 17, mobTextSize: 14, gap: 36,
        items: [
          { image: `${ASSET}luxesteel-problem.webp`, alt: 'জুতার অগোছালো স্তূপ', title: 'পরিচিত সমস্যা?', text: 'দরজার পাশে জুতার অগোছালো স্তূপে ঘরের সৌন্দর্য নষ্ট হয়।' },
          { image: `${ASSET}luxesteel-solution.webp`, alt: 'গোছানো শু র‍্যাক', title: 'সমাধান', sub: 'Zabely', badge: 'LuxeSteel', text: 'জুতা গুছিয়ে রাখুন পরিপাটি ও সুন্দরভাবে।' },
        ],
      }, { cols: 2, ratio: '4/3', m: { cols: 1, ratio: '16/10' } }),
    ])], { padT: 34, padB: 10, padL: 28, padR: 28, m: { padL: 14, padR: 14, padT: 22 } }, { name: 'Problem → solution (photos 4:3, 1000×750 px)', maxW: 1180 }),

    // Quality: three compact cards (photo beside on desktop, photo on top on phones)
    sc([cl(12, [
      shead('প্রোডাক্টের মান ও গুণগত দিক'), underline(),
      wd('cards', {
        dir: 'row', tabDir: 'stack', mobDir: 'stack', mobText: false, imgW: 42, titleSize: 20, mobTitleSize: 14, textSize: 14, gap: 18,
        items: [
          { image: `${ASSET}luxesteel-q1.webp`, alt: 'SS 201 Stainless Steel', title: 'SS 201 Stainless Steel', text: 'স্টেইনলেস স্টিলের তৈরি ফ্রেম ও লেয়ার।' },
          { image: `${ASSET}luxesteel-q2.webp`, alt: '০.৮ মিমি Pipe Thickness', title: '০.৮ মিমি Pipe Thickness', text: 'নির্দিষ্ট পাইপের পুরুত্ব।' },
          { image: `${ASSET}luxesteel-q3.webp`, alt: '৪টি ব্যবহারযোগ্য লেয়ার', title: '৪টি ব্যবহারযোগ্য লেয়ার', text: 'পরিবারের জুতা গুছিয়ে রাখার সুবিধা।' },
        ],
      }, { cols: 3, ratio: '4/3', marT: 14, t: { cols: 3 }, m: { cols: 3, ratio: '5/4', marT: 8 } }),
    ])], { padT: 30, padB: 10, padL: 28, padR: 28, m: { padL: 10, padR: 10 } }, { name: 'Quality close-ups (3 photos 4:3, 800×600 px)', maxW: 1180 }),

    // Reviews: horizontal cards; one at a time with dots on phones
    sc([cl(12, [
      shead('আমাদের গ্রাহকদের অভিজ্ঞতা'), underline(),
      wd('reviews', { layout: 'slider', card: 'compact', autoplay: true, interval: 5, arrows: false, dots: true, gap: 16, items: [
        rv('মেহেদী হাসান', 'ঢাকা', '“র‍্যাকটি খুব মজবুত এবং দেখতে খুব সুন্দর। ঘরের জুতাগুলো এখন পরিপাটি আছে!”', 1),
        rv('নুসরাত জাহান', 'চট্টগ্রাম', '“স্টেইনলেস স্টিলের হওয়ায় খুব ভালো, পরিষ্কার রাখা অনেক সহজ।”', 2),
        rv('আরিফুল ইসলাম', 'সিলেট', '“৪ লেয়ার হওয়ায় পরিবারের সবার জুতা গুছিয়ে রাখতে পারি। বেশ উপকারী।”', 3),
      ] }, { cols: 3, marT: 14, t: { cols: 2 }, m: { cols: 1 } }),
      wd('text', { text: 'নমুনা রিভিউ: এডিটরে গিয়ে আপনার আসল কাস্টমারের রিভিউ ও ছবি বসান (গোল ছবি ২০০×২০০ px)।' }, { align: 'center', size: 12, color: 'muted' }),
    ])], { padT: 26, padB: 14, padL: 28, padR: 28, m: { padL: 14, padR: 14 } }, { name: 'Customer reviews (round photos 200×200 px)', maxW: 1180 }),

    // Special offer banner
    sc([cl(12, [
      wd('pricetiles', { variant: 'banner', showDelivery: true, title1: 'বিশেষ', title2: 'অফার', sub: 'এখনই অর্ডার করে ঘরের সৌন্দর্যে যোগ করুন নতুন মাত্রা!' }, {}),
    ])], { padT: 26, padB: 20, padL: 28, padR: 28, m: { padL: 12, padR: 12 } }, { name: 'Special offer banner', maxW: 1180 }),

    // The order form is the shop's own system
    enPrice(orderSection('অর্ডার করতে নিচের তথ্য দিন')), footer(),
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
  { key: 'showcase', name: 'Showcase Orange', description: 'Cream and orange product page: hero with 3-tile price strip, problem → solution cards, quality close-ups, customer reviews, special-offer banner. Photos have recommended sizes in the editor.',
    theme: t({ bg: '#fdf8f4', surface: '#ffffff', text: '#1b1740', muted: '#5a5670', accent: '#f26b0f', accentText: '#ffffff', deep: '#c2410c', font: 'hind', radius: 22 }, LIGHT),
    build: showcaseSections },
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
