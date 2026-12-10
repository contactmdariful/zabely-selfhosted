/**
 * Read-only audit of the live site behind Cloudflare: every image the pages load (status, type, size,
 * cache status, broken or zero-size), plus cache behaviour of the HTML and API, security headers, and
 * what Cloudflare does to the page. Opens pages on a phone-sized screen, scrolls to trigger lazy images.
 *   BASE=https://zabely.com node e2e/image-audit.mjs
 */
import { chromium } from 'playwright';

const BASE = process.env.BASE || 'https://zabely.com';
const origin = new URL(BASE).origin;
const api = async (p) => (await fetch(`${BASE}${p}`, { headers: { apikey: 'x' } })).json();
const first = async (t, f = '') => (await api(`/rest/v1/${t}?select=slug&limit=3${f}`)).map((x) => x.slug);
const products = await first('products', '&is_active=eq.true&order=created_at.desc');
const categories = await first('categories', '&is_active=eq.true');
const brands = await first('brands', '&is_active=eq.true');
const paths = ['/', '/shop', ...products.map((s) => `/product/${s}`), ...categories.slice(0, 2).map((s) => `/category/${s}`), ...brands.slice(0, 1).map((s) => `/brand/${s}`)];

const browser = await chromium.launch();
const problems = [];
const seen = new Map();
for (const [name, vp] of [['phone', { width: 390, height: 844 }], ['desktop', { width: 1440, height: 900 }]]) {
  const ctx = await browser.newContext({ viewport: vp, isMobile: name === 'phone', hasTouch: name === 'phone' });
  // Pixel/Clarity/fonts stay out so the audit never counts as visitor traffic
  await ctx.route((u) => /facebook\.|clarity\.ms|googletagmanager|google-analytics/.test(new URL(u).hostname), (r) => r.abort());
  await ctx.route((u) => new URL(u).pathname === '/functions/v1/meta-capi', (r) => r.fulfill({ status: 202, contentType: 'application/json', body: '{"success":true}' }));
  const tab = await ctx.newPage();
  tab.on('response', (r) => {
    const req = r.request();
    const u = new URL(r.url());
    const type = r.headers()['content-type'] || '';
    const isImg = req.resourceType() === 'image' || type.startsWith('image/');
    if (!isImg) {
      if (r.status() >= 400 && u.origin === origin) problems.push(`[${name}] ${r.status()} ${u.pathname}`);
      return;
    }
    const h = r.headers();
    seen.set(`${name} ${r.url()}`, { name, url: r.url(), status: r.status(), type, len: Number(h['content-length'] || 0), cf: h['cf-cache-status'] || '-', cc: h['cache-control'] || '-', host: u.host });
  });
  tab.on('requestfailed', (r) => { if (!/facebook|clarity|googletag/.test(r.url())) problems.push(`[${name}] request failed ${r.url().slice(0, 140)} ${r.failure()?.errorText}`); });
  for (const p of paths) {
    await tab.goto(`${BASE}${p}`, { waitUntil: 'networkidle', timeout: 60_000 }).catch((e) => problems.push(`[${name}] ${p} did not settle: ${e.message.slice(0, 80)}`));
    for (let y = 0; y < 8; y++) { await tab.mouse.wheel(0, 900); await tab.waitForTimeout(250); }
    await tab.waitForTimeout(800);
    const broken = await tab.evaluate(() => [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.src && !i.src.startsWith('data:')).map((i) => i.currentSrc || i.src));
    for (const b of broken) problems.push(`[${name}] BROKEN IMAGE on ${p}: ${b.slice(0, 160)}`);
    const noAlt = await tab.evaluate(() => [...document.images].filter((i) => !i.hasAttribute('alt')).length);
    if (noAlt) console.log(`note [${name}] ${p}: ${noAlt} image(s) without alt`);
  }
  await ctx.close();
}
await browser.close();

const rows = [...seen.values()];
console.log(`\nIMAGES: ${rows.length} requests (phone + desktop)`);
const by = (k) => rows.reduce((a, r) => ((a[r[k]] = (a[r[k]] || 0) + 1), a), {});
console.log('by status:', JSON.stringify(by('status')));
console.log('by host:', JSON.stringify(by('host')));
console.log('by cf-cache-status:', JSON.stringify(by('cf')));
console.log('by type:', JSON.stringify(by('type')));
for (const r of rows.filter((x) => x.status >= 400)) console.log(`BAD ${r.status} ${r.url.slice(0, 160)}`);
for (const r of rows.filter((x) => x.len > 250_000).sort((a, b) => b.len - a.len).slice(0, 12)) console.log(`BIG ${(r.len / 1024) | 0} KB ${r.type} ${r.url.slice(0, 140)}`);
for (const r of rows.filter((x) => x.host !== new URL(BASE).host).slice(0, 12)) console.log(`OTHER HOST ${r.status} ${r.url.slice(0, 140)}`);
const uncached = rows.filter((x) => x.host === new URL(BASE).host && x.cf !== 'HIT' && x.cf !== '-');
console.log(`own-host images not served from Cloudflare cache: ${uncached.length}`);
for (const r of uncached.slice(0, 8)) console.log(`  ${r.cf} ${r.cc.slice(0, 50)} ${r.url.slice(0, 120)}`);

// Headers of the HTML, API and assets as Cloudflare sends them
for (const p of ['/', '/product/' + products[0], '/rest/v1/rpc/storefront_bootstrap', '/robots.txt', '/sitemap.xml', '/cdn-cgi/trace', '/up', '/favicon.ico', '/admin']) {
  const r = await fetch(`${BASE}${p}`, { method: p.includes('rpc') ? 'POST' : 'GET', headers: { apikey: 'x', 'content-type': 'application/json' }, body: p.includes('rpc') ? '{}' : undefined, redirect: 'manual' });
  const h = r.headers;
  console.log(`HDR ${r.status} ${p.slice(0, 50)} | server=${h.get('server')} cf-cache=${h.get('cf-cache-status') || '-'} cc=${(h.get('cache-control') || '-').slice(0, 45)} ct=${(h.get('content-type') || '').slice(0, 30)} enc=${h.get('content-encoding') || '-'} alt-svc=${h.get('alt-svc') ? 'h3' : '-'}`);
}
const sec = await fetch(BASE + '/');
for (const k of ['strict-transport-security', 'x-content-type-options', 'x-frame-options', 'referrer-policy', 'content-security-policy', 'set-cookie']) console.log(`SEC ${k}: ${sec.headers.get(k) ? 'yes' : 'no'}`);
// http -> https and www -> apex
const h1 = await fetch(BASE.replace('https', 'http') + '/shop', { redirect: 'manual' });
console.log(`HTTP→HTTPS: ${h1.status} → ${h1.headers.get('location')}`);
const w = await fetch('https://www.zabely.com/shop', { redirect: 'manual' });
console.log(`www: ${w.status} → ${w.headers.get('location') || '(serves directly)'}`);

console.log(`\nPROBLEMS: ${problems.length}`);
for (const p of problems.slice(0, 60)) console.log('  ' + p);
