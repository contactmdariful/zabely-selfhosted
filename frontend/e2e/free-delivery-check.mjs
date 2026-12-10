/** Read-only: does the product page say "free delivery" under the price? (phone size, live site) */
import { chromium } from 'playwright';
const BASE = process.env.BASE || 'https://zabely.com';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
await ctx.route((u) => /facebook\.|clarity\.ms|googletagmanager/.test(new URL(u).hostname), (r) => r.abort());
await ctx.route((u) => new URL(u).pathname === '/functions/v1/meta-capi', (r) => r.fulfill({ status: 202, contentType: 'application/json', body: '{"ok":true}' }));
const tab = await ctx.newPage();
await tab.goto(`${BASE}/shop`, { waitUntil: 'domcontentloaded' });
await tab.waitForSelector('a[href^="/product/"]', { timeout: 30000 });
const slugs = [...new Set(await tab.$$eval('a[href^="/product/"]', (a) => a.map((x) => x.getAttribute('href'))))].slice(0, 8);
for (const href of slugs) {
  await tab.goto(`${BASE}${href}`, { waitUntil: 'domcontentloaded' });
  await tab.waitForSelector('h1', { timeout: 30000 }).catch(() => {});
  await tab.waitForTimeout(2500);
  const note = await tab.locator('[data-testid="free-delivery-note"]').count();
  const badge = (await tab.locator('main').innerText().catch(() => '')).includes('ফ্রি ডেলিভারি');
  const price = await tab.locator('[data-order-source="price_box"]').first().boundingBox().catch(() => null);
  const box = note ? await tab.locator('[data-testid="free-delivery-note"]').first().boundingBox() : null;
  console.log(`${href}: free-delivery line=${note ? 'YES' : 'no'}  text mentions free delivery=${badge}  y(price)=${price ? Math.round(price.y) : '-'} y(line)=${box ? Math.round(box.y) : '-'}`);
}
await browser.close();
