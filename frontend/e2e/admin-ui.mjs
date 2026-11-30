/**
 * Admin layout audit on the CI copy (read-only: no form is submitted).
 * Signs in, then on desktop, tablet and phone sizes: dashboard, every sidebar group and sub-menu link,
 * collapsed sidebar, notifications, account menu and the header search. Records page errors, failed
 * API calls, links that land on the wrong page, horizontal overflow, and saves screenshots to $OUT/shots
 * (kept only as a 1-day workflow artifact: admin pages show customer data).
 *   BASE=http://127.0.0.1:4173 ADMIN_EMAIL=… ADMIN_PASSWORD=… OUT=/tmp/x node e2e/admin-ui.mjs
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const BASE = process.env.BASE || 'http://127.0.0.1:4173';
const OUT = (process.env.OUT || '/tmp/admin-ui') + '/shots';
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const problems = [];

async function session(name, viewport) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: viewport.width < 800 ? 2 : 1 });
  await ctx.route((url) => new URL(url).origin !== BASE, (r) => r.abort());
  await ctx.route((url) => new URL(url).pathname === '/functions/v1/meta-capi', (r) => r.fulfill({ status: 202, contentType: 'application/json', body: '{"success":true}' }));
  const tab = await ctx.newPage();
  tab.on('pageerror', (e) => problems.push(`[${name}] PAGE ERROR ${tab.url().replace(BASE, '')} ${String(e.message).slice(0, 200)}`));
  tab.on('response', async (r) => {
    const u = new URL(r.url());
    if (u.origin !== BASE || !/^\/(rest|auth|functions|storage)\/v1\//.test(u.pathname) || r.status() < 400) return;
    let b = ''; try { b = (await r.text()).slice(0, 160); } catch {}
    problems.push(`[${name}] API ${r.status()} ${r.request().method()} ${u.pathname}${u.search.slice(0, 120)} ${b}`);
  });
  tab.on('request', (r) => {
    const m = r.method(); const u = new URL(r.url());
    if (u.origin === BASE && /^\/rest\/v1\/(?!rpc)/.test(u.pathname) && !['GET', 'HEAD', 'OPTIONS'].includes(m)) problems.push(`[${name}] UNEXPECTED WRITE ${m} ${u.pathname}`);
  });
  await tab.goto(BASE + '/admin/login', { waitUntil: 'networkidle' });
  await tab.fill('#email', process.env.ADMIN_EMAIL);
  await tab.fill('#password', process.env.ADMIN_PASSWORD);
  await tab.click('button[type=submit]');
  await tab.waitForURL((u) => !u.pathname.endsWith('/admin/login'), { timeout: 30_000 });
  return { ctx, tab };
}
const shot = (tab, file, fullPage = false) => tab.screenshot({ path: `${OUT}/${file}.png`, fullPage });
const overflow = (tab) => tab.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const settle = (tab) => tab.waitForLoadState('networkidle', { timeout: 30_000 }).catch(() => {}).then(() => tab.waitForTimeout(800));

// ---------- desktop
{
  const { ctx, tab } = await session('desktop', { width: 1440, height: 900 });
  await tab.goto(BASE + '/admin', { waitUntil: 'networkidle' });
  await tab.waitForTimeout(2500);
  await tab.mouse.wheel(0, 3000); await tab.waitForTimeout(2500); await tab.mouse.wheel(0, -6000);
  await shot(tab, 'desktop-dashboard-top');
  await shot(tab, 'desktop-dashboard-full', true);
  let text = await tab.evaluate(() => document.body.innerText);
  for (const want of ['Needs attention', 'Orders today', "Today's profit", 'Revenue', 'New Customers', 'Delivery Success', 'Sales Revenue', 'Orders Overview', 'Stock', 'Recent Orders', 'Order Funnel', 'Order Sources', 'Best Selling Products', 'More reports']) {
    if (!text.includes(want)) problems.push(`[desktop] dashboard missing "${want}"`);
  }
  await tab.getByRole('button', { name: /More reports/ }).click();
  await tab.waitForTimeout(3000);
  text = await tab.evaluate(() => document.body.innerText);
  for (const want of ['All time', 'Advance payments', 'Order limits', 'Revenue by Zone']) {
    if (!text.includes(want)) problems.push(`[desktop] more reports missing "${want}"`);
  }
  await shot(tab, 'desktop-dashboard-more', true);
  await tab.getByRole('button', { name: /More reports/ }).click();
  const tiles = await tab.locator('text=Needs attention').locator('xpath=ancestor::div[contains(@class,"rounded")][1]').locator('a').allInnerTexts();
  console.log('attention tiles:', tiles.map((t) => t.replace(/\s+/g, ' ')).join(' | '));
  // New Order shortcut opens the create-order form
  await tab.getByRole('link', { name: 'New Order', exact: true }).click();
  await tab.waitForTimeout(2500);
  const dialogs = await tab.locator('[role=dialog]').count();
  console.log('New Order shortcut -> ', await tab.evaluate(() => location.pathname + location.search), 'dialog open:', dialogs);
  if (!dialogs) problems.push('[desktop] New Order shortcut did not open the create-order form');
  await tab.keyboard.press('Escape');
  await tab.goto(BASE + '/admin/inventory?filter=low', { waitUntil: 'networkidle' });
  await tab.waitForTimeout(1000);
  await tab.goto(BASE + '/admin', { waitUntil: 'networkidle' });
  await tab.waitForTimeout(2500);
  console.log('dashboard overflow px:', await overflow(tab));

  // every group and every sub-menu link
  const nav = tab.locator('nav[aria-label="Admin menu"]').first();
  const blocks = nav.locator(':scope > div');
  const count = await blocks.count();
  let checked = 0;
  for (let gi = 0; gi < count; gi++) {
    const block = blocks.nth(gi);
    const btn = block.locator(':scope > button');
    if (!(await btn.count())) continue; // Dashboard is a plain link
    const label = (await btn.innerText()).split('\n')[0].trim();
    if ((await btn.getAttribute('aria-expanded')) !== 'true') { await btn.click(); await tab.waitForTimeout(200); }
    const items = await block.locator('ul a').evaluateAll((as) => as.map((a) => ({ text: a.innerText.trim(), href: a.getAttribute('href'), ext: a.target === '_blank' })));
    for (const it of items) {
      if (it.ext) continue;
      const b2 = nav.locator(':scope > div').nth(gi);
      if ((await b2.locator(':scope > button').getAttribute('aria-expanded')) !== 'true') await b2.locator(':scope > button').click();
      await b2.locator(`ul a[href="${it.href}"]`).first().click();
      await settle(tab);
      checked++;
      const now = await tab.evaluate(() => location.pathname);
      const wantPath = it.href.split('?')[0];
      const active = await nav.locator('ul a[aria-current="page"]').allInnerTexts();
      const ok = now === wantPath && active.length === 1;
      console.log(`${ok ? 'OK ' : 'BAD'} ${label} > ${it.text} -> ${now} | active: ${active.join(',') || '-'} | overflow ${await overflow(tab)}`);
      if (!ok) problems.push(`[desktop] ${label} > ${it.text} landed on ${now} (active: ${active.join(',') || 'none'}), wanted ${wantPath}`);
      if (/Couriers|SMS Logs|Incomplete|Follow-up|Inventory Alerts|All Orders|All Products/.test(it.text)) await shot(tab, `desktop-${label}-${it.text}`.replace(/[^a-z0-9-]+/gi, '_'));
    }
  }
  console.log('sub-menu links checked:', checked);
  if (checked < 40) problems.push(`[desktop] only ${checked} sub-menu links checked`);
  // orders queue applied from the sidebar
  await tab.goto(BASE + '/admin/orders?stage=to_pack', { waitUntil: 'networkidle' });
  await tab.waitForTimeout(1500);
  const pressed = await tab.locator('[aria-label="Work queues"] button[aria-pressed="true"]').allInnerTexts();
  console.log('orders ?stage=to_pack -> pressed queue:', pressed.join(','));
  if (!pressed.join(',').includes('To pack')) problems.push('[desktop] ?stage=to_pack did not select the To pack queue');

  // header search
  await tab.goto(BASE + '/admin', { waitUntil: 'networkidle' });
  await tab.fill('form[role=search] input', '01');
  await tab.press('form[role=search] input', 'Enter');
  await settle(tab);
  const searchVal = await tab.locator('input[placeholder="Search orders..."]').inputValue().catch(() => '');
  console.log('search -> ', await tab.evaluate(() => location.pathname), 'orders search box:', JSON.stringify(searchVal));
  if (searchVal !== '01') problems.push('[desktop] header search did not fill the orders search');

  // notifications + account menu
  await tab.getByRole('button', { name: /^Notifications/ }).click();
  await tab.waitForTimeout(600);
  await shot(tab, 'desktop-notifications');
  await tab.keyboard.press('Escape');
  await tab.getByRole('button', { name: 'Account menu' }).click();
  await tab.waitForTimeout(600);
  await shot(tab, 'desktop-account-menu');
  await tab.keyboard.press('Escape');

  // collapsed sidebar
  await tab.getByRole('button', { name: /Collapse or expand menu/ }).click();
  await tab.waitForTimeout(600);
  await shot(tab, 'desktop-collapsed');
  await ctx.close();
}

// ---------- tablet (desktop layout, narrower)
{
  const { ctx, tab } = await session('tablet', { width: 820, height: 1180 });
  await tab.goto(BASE + '/admin', { waitUntil: 'networkidle' });
  await tab.waitForTimeout(3000);
  await shot(tab, 'tablet-dashboard-full', true);
  console.log('tablet overflow px:', await overflow(tab));
  await ctx.close();
}

// ---------- phone
{
  const { ctx, tab } = await session('phone', { width: 390, height: 844 });
  await tab.goto(BASE + '/admin', { waitUntil: 'networkidle' });
  await tab.waitForTimeout(3000);
  await shot(tab, 'phone-dashboard-top');
  await shot(tab, 'phone-dashboard-full', true);
  const firstScreen = await tab.evaluate(() => [...document.querySelectorAll('nav[aria-label="Shortcuts"] a')].map((a) => Math.round(a.getBoundingClientRect().top)));
  console.log('phone shortcut rows (top px):', [...new Set(firstScreen)].join(','));
  const attentionTop = await tab.evaluate(() => { const el = [...document.querySelectorAll('div')].find((d) => d.textContent?.trim().startsWith('Needs attention')); return el ? Math.round(el.getBoundingClientRect().top) : -1; });
  console.log('phone "Needs attention" starts at px:', attentionTop);
  await tab.locator('[aria-label="Period"]').click();
  await tab.getByRole('option', { name: 'Today' }).click();
  await tab.waitForTimeout(2500);
  await tab.evaluate(() => window.scrollTo(0, 0));
  await shot(tab, 'phone-dashboard-today', true);
  const ov = await overflow(tab);
  console.log('phone overflow px:', ov);
  if (ov > 2) problems.push(`[phone] dashboard is ${ov}px wider than the screen`);
  await tab.getByRole('button', { name: 'Open menu' }).click();
  await tab.waitForTimeout(700);
  await tab.locator('[role=dialog] nav button', { hasText: 'Settings' }).click();
  await tab.waitForTimeout(400);
  await shot(tab, 'phone-menu-open');
  await tab.locator('[role=dialog] nav a', { hasText: 'Couriers' }).click();
  await settle(tab);
  console.log('phone menu -> ', await tab.evaluate(() => location.pathname + location.search), 'drawer open:', await tab.locator('[role=dialog]').count());
  await shot(tab, 'phone-couriers');
  await tab.getByRole('button', { name: 'Search orders' }).click();
  await tab.waitForTimeout(400);
  await shot(tab, 'phone-search');
  for (const p of ['/admin/orders', '/admin/products', '/admin/customers', '/admin/settings?tab=sms']) {
    await tab.goto(BASE + p, { waitUntil: 'networkidle' });
    await tab.waitForTimeout(1200);
    const o = await overflow(tab);
    console.log(`phone ${p} overflow px: ${o}`);
  }
  await ctx.close();
}

await browser.close();
console.log(`\nPROBLEMS (${problems.length})`);
for (const p of [...new Set(problems)]) console.log(' -', p);
