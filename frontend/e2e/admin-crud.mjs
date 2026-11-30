/**
 * Admin add/edit/delete audit on the CI copy (sandbox: no SMS/courier/Meta leave the runner).
 * Signs in through the real form, then: categories, brands, products, orders (status, trash, delete),
 * customers. Logs every API write and every failed call or error toast.
 *   BASE=http://127.0.0.1:4173 ADMIN_EMAIL=… ADMIN_PASSWORD=… node e2e/admin-crud.mjs
 */
import { chromium } from 'playwright';

const BASE = process.env.BASE || 'http://127.0.0.1:4173';
const stamp = Date.now().toString(36);
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.route((url) => new URL(url).origin !== BASE, (r) => r.abort());
const tab = await ctx.newPage();
const problems = [];
let writes = [];
tab.on('response', async (r) => {
  const u = new URL(r.url());
  if (u.origin !== BASE || !/^\/(rest|auth|functions|storage)\/v1\//.test(u.pathname)) return;
  const m = r.request().method();
  if (m !== 'GET' && m !== 'HEAD' && m !== 'OPTIONS') writes.push(`${r.status()} ${m} ${u.pathname}`);
  if (r.status() >= 400) {
    let b = '';
    try { b = (await r.text()).slice(0, 200); } catch {}
    problems.push(`API ${r.status()} ${m} ${u.pathname}${u.search.slice(0, 100)} ${b}`);
  }
});
tab.on('pageerror', (e) => problems.push(`PAGE ERROR ${String(e.message).slice(0, 200)}`));
tab.on('dialog', (d) => d.accept());
const toasts = async () => (await tab.locator('[role="status"], [role="alert"], li[data-sonner-toast]').allInnerTexts().catch(() => []))
  .map((t) => t.replace(/\s+/g, ' ').trim()).filter((t) => /error|fail|exist|denied|invalid|wrong|could not|unable/i.test(t));
let n = 0;
async function step(name, fn) {
  writes = [];
  const before = problems.length;
  let result = 'ok';
  try { await fn(); } catch (e) { result = 'FAIL ' + String(e.message).split('\n')[0].slice(0, 160); }
  await tab.waitForTimeout(1500);
  for (const t of await toasts()) problems.push(`TOAST [${name}] ${t.slice(0, 200)}`);
  console.log(`STEP ${++n} ${name}: ${result} | writes: ${writes.join(', ') || '-'}${problems.length > before ? ' | NEW PROBLEMS: ' + problems.slice(before).join(' || ') : ''}`);
}
const go = (p) => tab.goto(BASE + p, { waitUntil: 'networkidle', timeout: 45_000 });
const text = async () => tab.evaluate(() => document.body.innerText);
const row = (name) => tab.locator('tr, [data-row], li, .card, div.border').filter({ hasText: name }).last();
const confirmDialog = async () => {
  const d = tab.locator('[role="alertdialog"], [role="dialog"]').last();
  await d.waitFor({ timeout: 8000 });
  await d.locator('button').filter({ hasText: /delete|confirm|yes|remove|continue|apply|update|move/i }).last().click();
};

// sign in
await go('/admin/login');
await tab.fill('#email', process.env.ADMIN_EMAIL);
await tab.fill('#password', process.env.ADMIN_PASSWORD);
await tab.click('button[type=submit]');
await tab.waitForURL((u) => !u.pathname.endsWith('/admin/login'), { timeout: 30_000 });
console.log('signed in');

// ---- categories
const cat = `Audit Category ${stamp}`;
await step('category add', async () => {
  await go('/admin/categories');
  await tab.getByRole('button', { name: /Add Category/ }).click();
  await tab.fill('#nameEn', cat);
  await tab.locator('[role="dialog"] button[type="submit"]').click();
  await tab.waitForTimeout(2000);
  if (!(await text()).includes(cat)) throw new Error('new category not in the list');
});
await step('category edit', async () => {
  await row(cat).locator('button').first().click();
  await tab.fill('#nameEn', cat + ' edited');
  await tab.locator('[role="dialog"] button[type="submit"]').click();
  await tab.waitForTimeout(2000);
  if (!(await text()).includes(cat + ' edited')) throw new Error('edit not shown');
});
await step('category delete', async () => {
  await row(cat + ' edited').locator('button').last().click();
  await confirmDialog();
  await tab.waitForTimeout(2000);
  await go('/admin/categories');
  if ((await text()).includes(cat + ' edited')) throw new Error('still listed after delete');
});

// ---- brands
const brand = `Audit Brand ${stamp}`;
await step('brand add', async () => {
  await go('/admin/brands');
  await tab.getByRole('button', { name: /add|new/i }).first().click();
  await tab.getByPlaceholder('e.g., Nike, Samsung').fill(brand);
  await tab.locator('[role="dialog"] button').filter({ hasText: /save|create|add|update/i }).last().click();
  await tab.waitForTimeout(2000);
  if (!(await text()).includes(brand)) throw new Error('new brand not in the list');
});
await step('brand delete', async () => {
  await row(brand).locator('button').last().click();
  await confirmDialog();
  await tab.waitForTimeout(2000);
  await go('/admin/brands');
  if ((await text()).includes(brand)) throw new Error('still listed after delete');
});

// ---- products
const prod = `Audit Product ${stamp}`;
await step('product create', async () => {
  await go('/admin/products/new');
  await tab.fill('#name_en', prod);
  await tab.fill('#cost_price', '500');
  await tab.fill('#price', '999');
  if (await tab.locator('#simple_stock').count()) await tab.fill('#simple_stock', '5');
  await tab.locator('button[type="submit"]').first().click();
  await tab.waitForTimeout(4000);
});
await step('product listed + edit price', async () => {
  await go('/admin/products');
  const search = tab.getByPlaceholder(/search/i).first();
  if (await search.count()) { await search.fill(prod); await tab.waitForTimeout(1500); }
  if (!(await text()).includes(prod)) throw new Error('new product not in the list');
  await tab.getByText(prod).first().click();
  await tab.waitForTimeout(2500);
  if (!(await tab.locator('#price').count())) await tab.goto(tab.url(), { waitUntil: 'networkidle' });
  await tab.fill('#price', '1099');
  await tab.locator('button[type="submit"]').first().click();
  await tab.waitForTimeout(3000);
});
await step('product delete', async () => {
  await go('/admin/products');
  const search = tab.getByPlaceholder(/search/i).first();
  if (await search.count()) { await search.fill(prod); await tab.waitForTimeout(1500); }
  await row(prod).locator('button').last().click();
  await tab.waitForTimeout(500);
  const del = tab.getByRole('menuitem', { name: /delete/i });
  if (await del.count()) await del.first().click();
  await confirmDialog();
  await tab.waitForTimeout(2000);
  await go('/admin/products');
  if (await search.count()) { await tab.getByPlaceholder(/search/i).first().fill(prod); await tab.waitForTimeout(1500); }
  if ((await text()).includes(prod)) throw new Error('still listed after delete');
});

// ---- orders: open one, change status, then trash and delete permanently
let orderNo = '';
await step('order open', async () => {
  await go('/admin/orders');
  const first = tab.locator('[aria-label="Select order"]').first();
  await first.waitFor({ timeout: 10000 });
  const r = tab.locator('tr').filter({ has: first });
  orderNo = ((await r.innerText()).match(/#?\b(\d{2,6})\b/) || [])[1] || '';
  await r.locator('td').nth(2).click();
  await tab.waitForTimeout(2500);
});
await step('order status → confirmed (bulk)', async () => {
  await go('/admin/orders');
  await tab.locator('[aria-label="Select order"]').first().check();
  await tab.getByRole('button', { name: /status/i }).first().click();
  const d = tab.locator('[role="dialog"], [role="alertdialog"]').last();
  await d.waitFor({ timeout: 8000 });
  await d.locator('button[role="combobox"], select').first().click();
  await tab.getByRole('option', { name: /confirm/i }).first().click();
  await d.locator('button').filter({ hasText: /update|apply|save|confirm/i }).last().click();
  await tab.waitForTimeout(3000);
});
await step('order → trash (bulk delete)', async () => {
  await go('/admin/orders');
  await tab.locator('[aria-label="Select order"]').first().check();
  await tab.getByRole('button', { name: /^delete$/i }).first().click();
  await confirmDialog();
  await tab.waitForTimeout(2500);
});
await step('trash → delete permanently', async () => {
  await go('/admin/orders');
  await tab.getByText(/^Trash$/).first().click().catch(async () => tab.locator('button,[role=tab]').filter({ hasText: /\(\d+\)/ }).nth(2).click());
  await tab.waitForTimeout(2000);
  await tab.locator('[aria-label="Select all"], [aria-label="Select order"]').first().check();
  await tab.getByRole('button', { name: /delete/i }).last().click();
  await confirmDialog();
  await tab.waitForTimeout(3000);
});

// ---- customers
await step('customer delete', async () => {
  await go('/admin/customers');
  const cb = tab.locator('input[type=checkbox], [role=checkbox]').nth(1);
  await cb.click();
  await tab.getByRole('button', { name: /delete/i }).first().click();
  await confirmDialog();
  await tab.waitForTimeout(2500);
});

// ---- a few settings saves
await step('settings: SMS tab save', async () => {
  await go('/admin/settings?tab=sms');
  await tab.getByRole('button', { name: /save/i }).first().click();
  await tab.waitForTimeout(2500);
});
await step('settings: couriers tab', async () => { await go('/admin/settings?tab=couriers'); });
await step('settings: meta tab', async () => { await go('/admin/settings?tab=meta'); });

console.log(`\nDONE ${problems.length} problem(s)`);
for (const p of problems) console.log('PROBLEM ' + p);
await browser.close();
