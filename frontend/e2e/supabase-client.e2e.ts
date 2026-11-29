/**
 * End-to-end: the app's own client (src/integrations/supabase/client.ts, real supabase-js)
 * against a running Laravel backend. Run with:
 *   VITE_SUPABASE_URL=http://127.0.0.1:8000 E2E_ADMIN_EMAIL=… E2E_ADMIN_PASSWORD=… npx vite-node e2e/supabase-client.e2e.ts
 * Exits non-zero on the first failed check.
 */
import { supabase } from '../src/integrations/supabase/client';
import { BACKEND_URL } from '../src/integrations/supabase/backend';
import { getOptimizedImageUrl } from '../src/lib/imageUtils';

let failures = 0;
const check = (name: string, ok: unknown, detail?: unknown) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  → ${JSON.stringify(detail)}`}`);
  if (!ok) failures++;
};

const email = process.env.E2E_ADMIN_EMAIL!;
const password = process.env.E2E_ADMIN_PASSWORD!;
const slug = `e2e-${Date.now()}`;

// --- visitor (anon) ---
{
  const { data, error } = await supabase.from('products').select('id, name_en, price').eq('slug', 'e2e-seed').maybeSingle();
  check('visitor can read an active product', !error && data?.name_en === 'E2E Seed', error ?? data);
  const hidden = await supabase.from('products').select('cost_price').limit(1);
  check('visitor cannot read cost_price', !!hidden.error, hidden.data);
  const boot = await supabase.rpc('storefront_bootstrap' as never);
  check('storefront_bootstrap rpc', !boot.error, boot.error);
  const costs = await supabase.rpc('staff_product_costs' as never, { _product_ids: [data?.id] } as never);
  check('visitor cannot call staff_product_costs', !!costs.error, costs.data);
  const denied = await supabase.from('products').insert({ name_en: 'x', slug: slug + '-anon' });
  check('visitor cannot insert products', !!denied.error, denied.status);
}

// --- admin login ---
const login = await supabase.auth.signInWithPassword({ email, password });
check('admin signs in', !login.error && !!login.data.session?.access_token, login.error);
{
  const { data: u } = await supabase.auth.getUser();
  check('getUser returns the admin', u.user?.email === email, u.user?.email);
  // Called the way AuthContext.tsx calls it.
  const ctx = await supabase.rpc('get_admin_auth_context', { _user_id: u.user!.id });
  const other = await supabase.rpc('get_admin_auth_context', { _user_id: '00000000-0000-0000-0000-000000000000' });
  check('get_admin_auth_context for someone else is empty', !other.error && !JSON.stringify(other.data).includes('admin'), other.data);
  check('get_admin_auth_context says admin', !ctx.error && JSON.stringify(ctx.data).includes('admin'), ctx.error ?? ctx.data);
  // Same as live Supabase: cost_price is never readable through the table, even for admins;
  // the admin panel gets it from staff_product_costs() (src/lib/productCosts.ts).
  const direct = await supabase.from('products').select('cost_price').eq('slug', 'e2e-seed').single();
  check('cost_price stays hidden from direct table reads', !!direct.error, direct.data);
  const seed = await supabase.from('products').select('id').eq('slug', 'e2e-seed').single();
  const cost = await supabase.rpc('staff_product_costs' as never, { _product_ids: [seed.data?.id] } as never);
  const row = (cost.data as { cost_price: number }[] | null)?.[0];
  check('admin gets cost_price via staff_product_costs', !cost.error && Number(row?.cost_price) === 120, cost.error ?? cost.data);
}

// --- admin write path: insert, embed, update, count, delete ---
{
  const ins = await supabase.from('products').insert({ name_en: 'E2E Product', slug, price: 499 }).select('id, slug').single();
  check('admin inserts a product (returns representation)', !ins.error && ins.data?.slug === slug, ins.error);
  const id = ins.data?.id as string;
  const cat = await supabase.from('categories').select('id').eq('slug', 'e2e-cat').single();
  const link = await supabase.from('product_categories').insert({ product_id: id, category_id: cat.data?.id });
  check('admin links a category', !link.error, link.error);
  const emb = await supabase.from('products').select('id, product_categories(category_id, categories(name_en))').eq('id', id).single();
  const embName = (emb.data as any)?.product_categories?.[0]?.categories?.name_en;
  check('nested embed works', !emb.error && embName === 'E2E Category', emb.error ?? emb.data);
  const upd = await supabase.from('products').update({ price: 550 }).eq('id', id).select('price').single();
  check('admin updates', !upd.error && Number(upd.data?.price) === 550, upd.error ?? upd.data);
  const cnt = await supabase.from('products').select('*', { count: 'exact', head: true }).like('slug', 'e2e-%');
  check('count with head:true', !cnt.error && cnt.count === 2, cnt.error ?? cnt.count);
  const del = await supabase.from('products').delete().eq('id', id);
  check('admin deletes', !del.error, del.error);
}

// --- storage: upload with the real supabase-js multipart body, public URL, thumbnail ---
{
  // 1×1 WebP
  const webp = Uint8Array.from(atob('UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA'), (c) => c.charCodeAt(0));
  const path = `e2e/${slug}.webp`;
  const up = await supabase.storage.from('product-images').upload(path, new Blob([webp], { type: 'image/webp' }), { cacheControl: '31536000', contentType: 'image/webp' });
  check('storage upload (supabase-js multipart)', !up.error, up.error);
  const { data: pub } = supabase.storage.from('product-images').getPublicUrl(path);
  check('public URL is on the backend origin', pub.publicUrl.startsWith(`${BACKEND_URL}/storage/v1/object/public/`), pub.publicUrl);
  const r1 = await fetch(pub.publicUrl);
  check('public file downloads', r1.status === 200 && (await r1.arrayBuffer()).byteLength === webp.byteLength, r1.status);
  const thumb = getOptimizedImageUrl(pub.publicUrl, 200, 70);
  check('thumbnail helper uses render endpoint', thumb.includes('/storage/v1/render/image/public/'), thumb);
  const r2 = await fetch(thumb);
  check('thumbnail renders', r2.status === 200 && (r2.headers.get('content-type') ?? '').includes('image/'), r2.status);
  const rm = await supabase.storage.from('product-images').remove([path]);
  check('storage remove', !rm.error, rm.error);
}

// --- session refresh and sign-out ---
{
  const { data: me } = await supabase.auth.getUser();
  const ref = await supabase.auth.refreshSession();
  check('refresh session', !ref.error && !!ref.data.session?.access_token, ref.error);
  const out = await supabase.auth.signOut();
  check('sign out', !out.error, out.error);
  const after = await supabase.rpc('get_admin_auth_context', { _user_id: me.user!.id });
  check('after sign-out the visitor has no admin role', !after.error && !JSON.stringify(after.data).includes('admin'), after.error ?? after.data);
}

console.log(failures ? `\n${failures} check(s) failed` : '\nAll end-to-end checks passed');
process.exit(failures ? 1 : 0);
