import { supabase } from '@/integrations/supabase/client';
import { withProductCosts } from '@/lib/productCosts';
import type { ProductWithDetails } from '@/types/database';

/**
 * Full product for the admin edit page (all relations + staff-only cost).
 * Explicit columns: cost_price is staff-only and comes from staff_product_costs().
 */
export const adminProductDetailQuery = (id: string) => ({
  queryKey: ['admin-product-detail', id] as const,
  staleTime: 30_000,
  queryFn: async (): Promise<ProductWithDetails> => {
    const { data: row, error } = await supabase.from('products').select(`id, name_en, slug, description_en, description_html, short_description, price, compare_price, sku, video_url, is_active, is_featured, free_shipping, brand_id, created_at, updated_at,
        offer_ends_at, warranty_text, warranty_terms, faqs, product_images(*), product_variants(*, size:sizes(*), color:colors(*)), product_categories(categories(*)), product_specifications(*)`).eq('id', id).single();
    if (error) throw error;
    const [data] = await withProductCosts([row]);
    return {
      ...data,
      faqs: (Array.isArray(data.faqs) ? data.faqs : []) as { q: string; a: string }[],
      images: data.product_images.sort((a, b) => a.sort_order - b.sort_order),
      variants: data.product_variants,
      categories: data.product_categories.map((r) => r.categories).filter(Boolean),
      specifications: data.product_specifications,
    } as ProductWithDetails;
  },
});

export const productEditPath = (id: string) => `/admin/products/${id}/edit`;
export const PRODUCT_NEW_PATH = '/admin/products/new';
