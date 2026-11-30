import { canTrack, onConsentChange } from './consent';
import { productionUrl } from './metaPolicy';

/**
 * Microsoft Clarity (visitor recordings, heatmaps, live traffic) for the storefront only.
 * - Never on /admin (customer data is shown there): stopped the moment an admin page opens.
 * - Follows the site's "Analytics" permission (and Global Privacy Control), like the other trackers.
 * - Form fields are masked by Clarity's default masking.
 */
const CLARITY_ID = ((import.meta.env.VITE_CLARITY_ID as string | undefined) ?? '').trim() || '';

type ClarityFn = ((...args: unknown[]) => void) & { q?: unknown[][] };
declare global { interface Window { clarity?: ClarityFn } }

let loaded = false;
let watching = false;
const isAdmin = (path: string) => /^\/admin(?:\/|$)/.test(path);

function load(id: string) {
  const c = ((...args: unknown[]) => { (c.q = c.q || []).push(args); }) as ClarityFn;
  window.clarity = window.clarity || c;
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.clarity.ms/tag/${encodeURIComponent(id)}`;
  document.head.appendChild(s);
  loaded = true;
}

/** Call on every route change. */
export async function syncClarity(pathname: string) {
  if (!/^[a-z0-9]{6,20}$/i.test(CLARITY_ID)) return;
  if (isAdmin(pathname)) {
    if (loaded) window.clarity?.('stop');
    return;
  }
  if (!productionUrl(window.location.href) || !(await canTrack('analytics'))) {
    if (loaded) window.clarity?.('consent', false);
    return;
  }
  if (!loaded) load(CLARITY_ID);
  else window.clarity?.('start');
  window.clarity?.('consent');
  if (!watching) {
    watching = true;
    onConsentChange(() => { void syncClarity(window.location.pathname); });
  }
}
