/**
 * Product page audit on the CI copy (throwaway data): the admin adds a warranty, an offer end time and
 * questions to the shoe rack and turns Clarity on in settings; then the product page is checked on a
 * phone and a desktop (offer block, delivery/payment promises, one title, FAQ data, reviews, order bar
 * not covered by the floating buttons). Screenshots go to $OUT/shots.
 *   BASE=… ADMIN_EMAIL=… ADMIN_PASSWORD=… OUT=… node e2e/product-page.mjs
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const BASE = process.env.BASE || 'http://127.0.0.1:4173';
const OUT = (process.env.OUT || '/tmp/product-page') + '/shots';
mkdirSync(OUT, { recursive: true });
const problems = [];
const browser = await chromium.launch();

async function ctxFor(viewport) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: viewport.width < 800 ? 2 : 1 });
  await ctx.route((url) => new URL(url).origin !== BASE, (r) => r.abort());
  await ctx.route((url) => new URL(url).pathname === '/functions/v1/meta-capi', (r) => r.fulfill({ status: 202, contentType: 'application/json', body: '{"success":true}' }));
  const tab = await ctx.newPage();
  tab.on('pageerror', (e) => problems.push(`PAGE ERROR ${tab.url().replace(BASE, '')} ${String(e.message).slice(0, 200)}`));
  tab.on('response', async (r) => {
    const u = new URL(r.url());
    if (u.origin === BASE && /^\/(rest|auth|functions|storage)\/v1\//.test(u.pathname) && r.status() >= 400) {
      let b = ''; try { b = (await r.text()).slice(0, 160); } catch {}
      problems.push(`API ${r.status()} ${r.request().method()} ${u.pathname}${u.search.slice(0, 100)} ${b}`);
    }
  });
  return { ctx, tab };
}

// ---- admin: product details + settings
const admin = await ctxFor({ width: 1366, height: 900 });
let slug = '';
{
  const { tab } = admin;
  await tab.goto(BASE + '/admin/login', { waitUntil: 'networkidle' });
  await tab.fill('#email', process.env.ADMIN_EMAIL);
  await tab.fill('#password', process.env.ADMIN_PASSWORD);
  await tab.click('button[type=submit]');
  await tab.waitForURL((u) => !u.pathname.endsWith('/admin/login'), { timeout: 30_000 });
  const p = await tab.evaluate(async () => {
    const r = await fetch('/rest/v1/products?select=id,slug,name_en&is_active=eq.true&order=price.desc&limit=20', { headers: { apikey: 'x' } });
    const rows = await r.json();
    return rows.find((x) => /স্টেইনলেস|Shoe/i.test(x.name_en)) || rows[0];
  });
  slug = p.slug;
  console.log('product:', p.name_en, '/', p.slug);

  await tab.goto(`${BASE}/admin/products/${p.id}/edit`, { waitUntil: 'networkidle' });
  await tab.waitForSelector('#warranty_text', { timeout: 20_000 });
  const ends = new Date(Date.now() + 3 * 86400_000 + 5 * 3600_000);
  const dhaka = new Date(ends.getTime() + 6 * 3600_000).toISOString().slice(0, 16);
  await tab.fill('#offer_ends_at', dhaka);
  await tab.fill('#warranty_text', 'স্টিলে মরিচা ধরলে লাইফটাইম গ্যারান্টি');
  await tab.fill('#warranty_terms', 'ঘরের ভিতরে স্বাভাবিক ব্যবহারে প্রযোজ্য; নোনা পানিতে বা বাইরে রাখলে প্রযোজ্য নয়');
  await tab.getByRole('button', { name: 'Add question' }).click();
  await tab.getByLabel('Question 1', { exact: true }).fill('কত জোড়া জুতা রাখা যায়?');
  await tab.getByLabel('Answer 1', { exact: true }).fill('প্রতিটি তাকে বড়দের ৩–৪ জোড়া, মোট প্রায় ১৬ জোড়া।');
  await tab.getByRole('button', { name: 'Add question' }).click();
  await tab.getByLabel('Question 2', { exact: true }).fill('জোড়া লাগাতে হয়?');
  await tab.getByLabel('Answer 2', { exact: true }).fill('না, সম্পূর্ণ তৈরি অবস্থায় পাঠানো হয়।');
  await tab.locator('button[type=submit]').first().click();
  await tab.waitForTimeout(4000);
  const saved = await tab.evaluate(async (id) => {
    const key = Object.keys(localStorage).find((k) => k.includes('auth-token'));
    const token = key ? JSON.parse(localStorage.getItem(key)).access_token : '';
    const r = await fetch(`/rest/v1/products?select=warranty_text,offer_ends_at,faqs&id=eq.${id}`, { headers: { apikey: 'x', authorization: `Bearer ${token}` } });
    return (await r.json())[0];
  }, p.id);
  console.log('saved product fields:', JSON.stringify(saved).slice(0, 300));
  if (!saved?.warranty_text || !saved?.offer_ends_at || (saved?.faqs || []).length !== 2) problems.push('product editor did not save warranty / offer end / questions');

  // Clarity setting
  await tab.goto(BASE + '/admin/settings?tab=clarity', { waitUntil: 'networkidle' });
  await tab.fill('#clarity-id', 'zbtest1234');
  await tab.getByRole('switch', { name: 'Clarity on or off' }).click();
  await tab.getByRole('button', { name: 'Save' }).click();
  await tab.waitForTimeout(2000);
  await tab.screenshot({ path: `${OUT}/admin-clarity.png` });
  const clarity = await tab.evaluate(async () => (await (await fetch('/rest/v1/site_settings?select=value&key=eq.clarity_config', { headers: { apikey: 'x' } })).json())[0]?.value);
  console.log('clarity setting (public read):', JSON.stringify(clarity));
  if (clarity?.project_id !== 'zbtest1234' || clarity?.enabled !== true) problems.push('Clarity setting not saved or not public');

  await tab.goto(BASE + '/admin/settings?tab=purchase-info', { waitUntil: 'networkidle' });
  await tab.waitForTimeout(1000);
  await tab.getByRole('button', { name: 'Save' }).click();
  await tab.waitForTimeout(1500);
  await tab.screenshot({ path: `${OUT}/admin-purchase-info.png` });
}
await admin.ctx.close();

// ---- storefront
for (const [label, viewport] of [['phone', { width: 390, height: 844 }], ['desktop', { width: 1366, height: 900 }]]) {
  const { ctx, tab } = await ctxFor(viewport);
  await tab.goto(`${BASE}/product/${slug}`, { waitUntil: 'networkidle' });
  await tab.waitForTimeout(3000);
  await tab.screenshot({ path: `${OUT}/${label}-product-top.png` });
  // Walk down the page so the lazy sections (reviews, related products) mount.
  for (let y = 0; y < 30; y++) { await tab.mouse.wheel(0, 700); await tab.waitForTimeout(250); }
  await tab.waitForTimeout(2500);
  await tab.screenshot({ path: `${OUT}/${label}-product-full.png`, fullPage: true });
  const text = await tab.evaluate(() => document.body.innerText);
  for (const want of ['সাশ্রয়', 'ক্যাশ অন ডেলিভারি', 'হাতে পেয়ে দেখে টাকা দিন', 'লাইফটাইম গ্যারান্টি', 'অফার শেষ হবে', 'পণ্যের বিবরণ', 'সাধারণ প্রশ্ন', 'কত জোড়া জুতা রাখা যায়?', 'ক্রেতাদের রিভিউ', 'এখনই অর্ডার করুন']) {
    if (!text.includes(want)) problems.push(`[${label}] product page missing "${want}"`);
  }
  const h1 = await tab.locator('h1').first().innerText();
  console.log(`[${label}] h1:`, h1, '| has "|":', h1.includes('|'));
  const faqLd = await tab.evaluate(() => [...document.querySelectorAll('script[type="application/ld+json"]')].some((s) => s.textContent?.includes('FAQPage')));
  console.log(`[${label}] FAQ structured data:`, faqLd);
  if (!faqLd) problems.push(`[${label}] no FAQPage structured data`);
  const overflow = await tab.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  console.log(`[${label}] overflow px:`, overflow);
  if (overflow > 2) problems.push(`[${label}] page ${overflow}px wider than the screen`);
  if (label === 'phone') {
    const overlap = await tab.evaluate(() => {
      const bar = document.querySelector('.product-sticky-bar')?.getBoundingClientRect();
      if (!bar) return 'no bar';
      return [...document.querySelectorAll('[data-floating]')].map((el) => {
        const r = el.getBoundingClientRect();
        return r.bottom > bar.top + 1 && r.height > 0 ? `overlaps (${Math.round(r.bottom)} > ${Math.round(bar.top)})` : 'clear';
      }).join(', ');
    });
    console.log('[phone] floating buttons vs order bar:', overlap);
    if (/overlaps|no bar/.test(overlap)) problems.push(`[phone] floating buttons: ${overlap}`);
    await tab.screenshot({ path: `${OUT}/phone-product-bottom.png` });
  }
  await tab.locator('#reviews').scrollIntoViewIfNeeded();
  await tab.getByRole('button', { name: 'রিভিউ লিখুন' }).click();
  await tab.waitForTimeout(800);
  await tab.screenshot({ path: `${OUT}/${label}-review-form.png` });
  await ctx.close();
}

await browser.close();
console.log(`\nPROBLEMS (${problems.length})`);
for (const p of [...new Set(problems)]) console.log(' -', p);
