/** Read-only: phone product page has no bottom menu and has the order bar; shop page keeps the menu. */
import { chromium } from 'playwright';
const BASE = process.env.BASE || 'https://zabely.com';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
await ctx.route((u) => /facebook\.|clarity\.ms|googletagmanager/.test(new URL(u).hostname), (r) => r.abort());
await ctx.route((u) => new URL(u).pathname === '/functions/v1/meta-capi', (r) => r.fulfill({ status: 202, contentType: 'application/json', body: '{"ok":true}' }));
const tab = await ctx.newPage();
for (const path of ['/product/zabely-luxesteel-shoe-organizer-rack', '/shop']) {
  await tab.goto(BASE + path, { waitUntil: 'domcontentloaded' });
  await tab.waitForTimeout(7000);
  const r = await tab.evaluate(() => {
    const bar = document.querySelector('[data-product-sticky-bar]')?.getBoundingClientRect();
    return { nav: !!document.querySelector('[data-mobile-nav]'), barBottom: bar ? Math.round(bar.bottom) : null, h: innerHeight, fl: [...document.querySelectorAll('[data-floating]')].map((e) => Math.round(e.getBoundingClientRect().bottom)) };
  });
  console.log(`RESULT ${path}: bottomMenu=${r.nav} orderBarBottom=${r.barBottom}/${r.h} floatingBottoms=${JSON.stringify(r.fl)}`);
  if (path.startsWith('/product')) await tab.screenshot({ path: 'product-phone.png' });
}
await browser.close();
