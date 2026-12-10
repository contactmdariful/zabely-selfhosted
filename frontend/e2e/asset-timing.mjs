/** Timing and headers of a few static and resized-image URLs on the live site (read-only). */
const BASE = process.env.BASE || 'https://zabely.com';
const prods = await (await fetch(`${BASE}/rest/v1/products?select=slug&is_active=eq.true&limit=1`, { headers: { apikey: 'x' } })).json();
const html = await (await fetch(`${BASE}/`)).text();
const assets = [...new Set([...html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.(?:png|webp|jpg|svg|js|css))"/g)].map((m) => m[1]))];
const imgs = await (await fetch(`${BASE}/rest/v1/product_images?select=image_url&limit=4`, { headers: { apikey: 'x' } })).json();
const urls = ['/assets/logo-CaB0T72F.png', ...assets.slice(0, 4), ...imgs.map((i) => i.image_url).filter((u) => u?.startsWith(BASE) || u?.startsWith('/')).slice(0, 3)];
for (const u of urls) for (let i = 1; i <= 3; i++) {
  const url = u.startsWith('http') ? u : BASE + u;
  const t = Date.now(); let line;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(30000) });
    const buf = await r.arrayBuffer();
    line = `${r.status} ${buf.byteLength} B in ${Date.now() - t} ms cf=${r.headers.get('cf-cache-status')} age=${r.headers.get('age') || '-'} type=${r.headers.get('content-type')} cc=${(r.headers.get('cache-control') || '-').slice(0, 40)} declared=${r.headers.get('content-length')}`;
  } catch (e) { line = `ERROR after ${Date.now() - t} ms: ${e.message}`; }
  console.log(`#${i} ${u.slice(0, 90)} → ${line}`);
}
// resized variants of one product image: first request vs repeat
const src = imgs.find((i) => i.image_url)?.image_url;
if (src) {
  const m = src.match(/\/storage\/v1\/object\/public\/(.+)$/);
  if (m) for (const w of [333, 401, 555]) for (let i = 1; i <= 2; i++) {
    const url = `${BASE}/storage/v1/render/image/public/${m[1].split('?')[0]}?width=${w}&quality=75&resize=contain`;
    const t = Date.now(); const r = await fetch(url); const b = await r.arrayBuffer();
    console.log(`resize w=${w} try ${i}: ${r.status} ${b.byteLength} B in ${Date.now() - t} ms cf=${r.headers.get('cf-cache-status')} type=${r.headers.get('content-type')}`);
  }
}
