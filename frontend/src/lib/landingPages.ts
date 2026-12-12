import { supabase } from '@/integrations/supabase/client';

export type BlockType =
  | 'hero' | 'problem' | 'solution' | 'benefits' | 'gallery' | 'video' | 'reviews' | 'steps'
  | 'compare' | 'offer' | 'faq' | 'story' | 'cta' | 'checkout';

export interface Block {
  id: string;
  type: BlockType;
  /** Layout variant of this block (each block type offers a few). */
  variant?: string;
  props: Record<string, any>;
}

export interface LandingTheme {
  /** Colours as CSS values. */
  bg: string; surface: string; text: string; muted: string; accent: string; accentText: string; deep: string;
  font: 'hind' | 'serif' | 'sans';
  radius: number;
  dark?: boolean;
}

export interface PageContent {
  theme: LandingTheme;
  blocks: Block[];
  /** Phone / WhatsApp shown in the sticky bar (optional). */
  phone?: string;
}

export interface LandingPage {
  id: string; slug: string; title: string; product_id: string | null; template_key: string;
  mode: 'builder' | 'html'; status: 'draft' | 'published';
  seo_title: string | null; seo_description: string | null; og_image: string | null; noindex: boolean;
  views: number; updated_at: string; content?: PageContent; custom_html?: string | null;
}

export interface LandingProduct {
  id: string; slug: string | null; name_en: string; price: number; compare_price: number | null;
  quantity_tiers: { qty: number; price: number }[]; images: string[];
}

async function call<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('landing-pages', { body });
  if (error) {
    let msg = error.message;
    try { const j = await (error as any).context?.json?.(); if (j?.error) msg = j.error; } catch { /* keep message */ }
    throw new Error(msg);
  }
  return data as T;
}

export const landingApi = {
  get: (slug: string) => call<{ page: LandingPage; product: LandingProduct | null }>({ action: 'get', slug }),
  view: (slug: string) => call<{ ok: boolean }>({ action: 'view', slug }).catch(() => undefined),
  list: () => call<{ pages: LandingPage[] }>({ action: 'list' }),
  load: (id: string) => call<{ page: LandingPage }>({ action: 'load', id }),
  save: (p: Partial<LandingPage> & { title: string }) => call<{ page: LandingPage }>({ action: 'save', ...p }),
  remove: (id: string) => call<{ ok: boolean }>({ action: 'delete', id }),
  duplicate: (id: string) => call<{ page: LandingPage }>({ action: 'duplicate', id }),
};

export const uid = () => Math.random().toString(36).slice(2, 9);

export const BLOCK_LABELS: Record<BlockType, string> = {
  hero: 'হিরো (প্রোডাক্ট + অফার)', problem: 'সমস্যা', solution: 'সমাধান', benefits: 'সুবিধা', gallery: 'ছবির গ্যালারি',
  video: 'ভিডিও', reviews: 'কাস্টমার রিভিউ', steps: 'ধাপ / কীভাবে ব্যবহার', compare: 'আগে-পরে / তুলনা', offer: 'অফার',
  faq: 'প্রশ্ন-উত্তর', story: 'গল্প / টেক্সট', cta: 'অর্ডার বাটন ব্যান্ড', checkout: 'চেকআউট (লক করা)',
};

export const BLOCK_VARIANTS: Partial<Record<BlockType, { key: string; label: string }[]>> = {
  hero: [{ key: 'split', label: 'বাম-ডান' }, { key: 'video', label: 'ভিডিও-ফার্স্ট' }, { key: 'full', label: 'ফুল-ফটো' }, { key: 'center', label: 'মাঝখানে' }],
  problem: [{ key: 'cards', label: 'কার্ড' }, { key: 'list', label: 'লিস্ট' }],
  benefits: [{ key: 'grid', label: 'গ্রিড' }, { key: 'rows', label: 'সারি' }, { key: 'icons', label: 'বড় আইকন' }],
  reviews: [{ key: 'cards', label: 'কার্ড' }, { key: 'quote', label: 'বড় কোট' }],
  gallery: [{ key: 'grid', label: 'গ্রিড' }, { key: 'strip', label: 'স্ট্রিপ' }],
  steps: [{ key: 'line', label: 'লাইন' }, { key: 'cards', label: 'কার্ড' }],
  offer: [{ key: 'box', label: 'বক্স' }, { key: 'band', label: 'ব্যান্ড' }],
};

export function defaultBlock(type: BlockType): Block {
  const p: Record<BlockType, Record<string, any>> = {
    hero: { eyebrow: 'সীমিত অফার', title: 'আপনার প্রোডাক্টের মূল সুবিধা এখানে লিখুন', subtitle: 'এক লাইনে বলুন কেন এটা আপনার দরকার।', cta: 'এখনই অর্ডার করুন', image: '', video: '', bullets: ['সারা দেশে ডেলিভারি', 'পণ্য হাতে পেয়ে টাকা দিন'] },
    problem: { title: 'এই সমস্যাগুলো কি আপনারও হয়?', items: [{ title: 'সমস্যা ১', text: 'সমস্যার ছোট বিবরণ।' }, { title: 'সমস্যা ২', text: 'সমস্যার ছোট বিবরণ।' }, { title: 'সমস্যা ৩', text: 'সমস্যার ছোট বিবরণ।' }] },
    solution: { title: 'তাই আমরা এনেছি এই সমাধান', text: 'প্রোডাক্টটি কীভাবে সমস্যা মেটায়, সহজ ভাষায় লিখুন।', image: '' },
    benefits: { title: 'কেন নেবেন', items: [{ icon: '✓', title: 'সুবিধা ১', text: 'ছোট বিবরণ' }, { icon: '✓', title: 'সুবিধা ২', text: 'ছোট বিবরণ' }, { icon: '✓', title: 'সুবিধা ৩', text: 'ছোট বিবরণ' }, { icon: '✓', title: 'সুবিধা ৪', text: 'ছোট বিবরণ' }] },
    gallery: { title: 'আসল ছবি', images: [] },
    video: { title: 'ভিডিওতে দেখুন', url: '', poster: '' },
    reviews: { title: 'কাস্টমাররা কী বলছেন', items: [{ name: 'কাস্টমারের নাম', place: 'ঢাকা', text: 'আসল রিভিউ এখানে বসান।', stars: 5 }] },
    steps: { title: 'ব্যবহার করবেন যেভাবে', items: [{ title: 'ধাপ ১', text: 'বিবরণ' }, { title: 'ধাপ ২', text: 'বিবরণ' }, { title: 'ধাপ ৩', text: 'বিবরণ' }] },
    compare: { title: 'আগে ও পরে', beforeLabel: 'আগে', afterLabel: 'পরে', beforeImage: '', afterImage: '', beforeText: '', afterText: '' },
    offer: { title: 'আজকের অফার', text: 'ফ্রি ডেলিভারি ও বিশেষ ছাড় পেতে এখনই অর্ডার করুন।', badge: 'সীমিত সময়', cta: 'অর্ডার করুন' },
    faq: { title: 'সাধারণ প্রশ্ন', items: [{ q: 'ডেলিভারি কত দিনে?', a: 'ঢাকায় ১-২ দিন, ঢাকার বাইরে ২-৪ দিন।' }, { q: 'পণ্য পছন্দ না হলে?', a: 'রিটার্ন পলিসি অনুযায়ী ফেরত নেওয়া হবে।' }] },
    story: { title: 'আমাদের কথা', text: 'এখানে আপনার গল্প বা বিস্তারিত লিখুন।', image: '' },
    cta: { title: 'আর দেরি না করে অর্ডার করুন', text: 'ক্যাশ অন ডেলিভারি, সারা দেশে।', cta: 'অর্ডার করুন' },
    checkout: { title: 'অর্ডার করুন', note: 'ক্যাশ অন ডেলিভারি। পণ্য হাতে পেয়ে টাকা দিন।' },
  };
  const v = BLOCK_VARIANTS[type]?.[0]?.key;
  return { id: uid(), type, ...(v ? { variant: v } : {}), props: structuredClone(p[type]) };
}
