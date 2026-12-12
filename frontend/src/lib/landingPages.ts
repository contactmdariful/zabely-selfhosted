import { supabase } from '@/integrations/supabase/client';

import type { PageContent } from '@/lib/lp/model';

export interface LandingPage {
  id: string; slug: string; title: string; product_id: string | null; template_key: string;
  mode: 'builder' | 'html'; status: 'draft' | 'published';
  seo_title: string | null; seo_description: string | null; og_image: string | null; noindex: boolean;
  views: number; updated_at: string; content?: PageContent; custom_html?: string | null;
}

export interface LandingProduct {
  id: string; slug: string | null; name_en: string; price: number; compare_price: number | null;
  quantity_tiers: { qty: number; price: number }[]; images: { image_url: string }[] | string[];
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
export const uid = (): string => Math.random().toString(36).slice(2, 9);
