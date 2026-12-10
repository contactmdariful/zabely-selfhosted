/** Which requests keep a product page from going idle (read-only, phone size, live site). */
import { chromium } from 'playwright';
const BASE = process.env.BASE || 'https://zabely.com';
const slugs = ['portable-telescopic-stool', 'zabely-luxesteel-shoe-organizer-rack'];
const browser = await chromium.launch();
for (const slug of slugs) for (let run = 1; run <= 2; run++) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await ctx.route((u) => /facebook\.|clarity\.ms|googletagmanager/.test(new URL(u).hostname), (r) => r.abort());
  await ctx.route((u) => new URL(u).pathname === '/functions/v1/meta-capi', (r) => r.fulfill({ status: 202, contentType: 'application/json', body: '{"success":true}' }));
  const tab = await ctx.newPage();
  const t0 = Date.now(); const pend = new Map(); const done = [];
  tab.on('request', (r) => pend.set(r, Date.now() - t0));
  tab.on('requestfinished', async (r) => { const s = pend.get(r); pend.delete(r); const resp = await r.response().catch(() => null); done.push({ ms: Date.now() - t0 - s, start: s, url: r.url(), status: resp?.status(), cf: resp?.headers()['cf-cache-status'], len: resp?.headers()['content-length'] }); });
  await tab.goto(`${BASE}/product/${slug}`, { waitUntil: 'commit' });
  await tab.waitForSelector('h1', { timeout: 30000 }).catch(() => {});
  const h1 = Date.now() - t0;
  await tab.waitForTimeout(15000);
  console.log(`\n== ${slug} run ${run}: h1 visible at ${h1} ms; still pending at 15 s: ${pend.size}`);
  for (const [r, s] of pend) console.log(`  PENDING since ${s} ms: ${r.method()} ${r.url().slice(0, 150)}`);
  for (const d of done.sort((a, b) => b.ms - a.ms).slice(0, 5)) console.log(`  slow ${d.ms} ms (start ${d.start}) ${d.status} cf=${d.cf} len=${d.len} ${d.url.slice(0, 130)}`);
  await ctx.close();
}
await browser.close();
