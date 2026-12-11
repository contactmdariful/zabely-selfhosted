import { chromium } from 'playwright';
const BASE = process.env.BASE || 'https://zabely.com';
const b = await chromium.launch();
for (const [label, vp] of [['desktop', { width: 1440, height: 900 }], ['phone', { width: 390, height: 844 }]]) {
  const ctx = await b.newContext({ viewport: vp, isMobile: vp.width < 800, hasTouch: vp.width < 800 });
  const p = await ctx.newPage();
  await p.goto(`${BASE}/shop`, { waitUntil: 'domcontentloaded' });
  const href = await p.locator('a[href^="/product/"]').first().getAttribute('href').catch(() => null);
  await p.goto(`${BASE}/product/${process.env.SLUG || 'zabely-luxesteel-shoe-organizer-rack'}`, { waitUntil: 'networkidle' }).catch(() => {});
  if (!(await p.locator('h1').count())) await p.goto(`${BASE}${href}`, { waitUntil: 'networkidle' });
  if (vp.width < 800) await p.evaluate(() => window.scrollTo(0, window.innerHeight));
  await p.waitForTimeout(1500);
  const r = await p.evaluate(() => {
    const t = document.body.innerText;
    const price = [...document.querySelectorAll('button[data-order-source="price_box"] span')].map(e => getComputedStyle(e).fontSize);
    const pr=[...document.querySelectorAll('span')].filter(e=>/^৳[\d,০-৯]+$/.test(e.textContent.trim())).map(e=>e.textContent.trim()+':'+getComputedStyle(e).fontSize);
    return { pr, bodyHas: t.includes('ফ্রি ডেলিভারি চলছে'), url: location.pathname, breadcrumbNav: !!document.querySelector('nav[aria-label="Breadcrumb"]'), inStockText: t.includes('স্টকে আছে'), callLine: t.includes('প্রশ্ন থাকলে'), freeNote: document.querySelector('[data-testid="free-delivery-note"]')?.textContent, priceSizes: price.slice(0, 3), launcher: !!document.querySelector('[data-testid="chat-launcher"]'), jsonLd: document.querySelectorAll('script[type="application/ld+json"]').length };
  });
  console.log(label, JSON.stringify(r));
  const l = p.locator('[data-testid="chat-launcher"]');
  if (await l.count()) { await l.click(); await p.waitForTimeout(300); console.log(label, 'options', await p.locator('[data-testid="chat-options"] a').evaluateAll(a => a.map(x => x.getAttribute('href')?.slice(0, 40) + ' | ' + x.textContent))); }
  await ctx.close();
}
await b.close();
