import type { QueryClient } from '@tanstack/react-query';

/**
 * Admin pages show what is in the database right now, without a browser reload.
 *
 * The app caches data for 5 minutes so the storefront feels instant. In the admin that made saved
 * changes look lost (price changed, list still old) until a reload. Here, on /admin:
 *  - any successful save — a mutation, a direct table write, an upload or a changing RPC — refreshes
 *    the queries on screen (the rest are marked stale and refresh when opened);
 *  - pages re-check their data when opened again or when the tab comes back (freshQueryDefaults).
 */
const READ_RPCS = new Set([
  'get_admin_auth_context', 'storefront_bootstrap', 'admin_dashboard_summary', 'public_order_number', 'staff_product_costs',
  'admin_list_review_phones', 'public_order_lookup_secure', 'admin_finance_report', 'admin_order_finance', 'admin_courier_payments',
  'admin_orders_finance',
]);

/** Query defaults that are fresher on /admin (re-check on open and tab return) and cache-first on the storefront. */
export const isAdminPath = () => typeof window !== 'undefined' && window.location.pathname.startsWith('/admin');
export const freshQueryDefaults = {
  staleTime: () => (isAdminPath() ? 15_000 : 5 * 60 * 1000),
  refetchOnMount: () => isAdminPath(),
  refetchOnWindowFocus: () => isAdminPath(),
};

let client: QueryClient | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;

function refreshSoon() {
  if (!client || !isAdminPath()) return;
  clearTimeout(timer);
  // Several writes in a row (save + log + upload) → one refresh.
  timer = setTimeout(() => { client?.invalidateQueries({ refetchType: 'active' }, { cancelRefetch: false }); }, 400);
}

/** Is this backend request a change (not a read)? */
export function isBackendWrite(url: string, method: string): boolean {
  const m = method.toUpperCase();
  if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS') return false;
  let path: string;
  try { path = new URL(url, 'http://x').pathname; } catch { return false; }
  if (path.startsWith('/rest/v1/rpc/')) {
    const name = path.slice('/rest/v1/rpc/'.length);
    return !READ_RPCS.has(name);
  }
  return path.startsWith('/rest/v1/') || path.startsWith('/storage/v1/object');
}

/** Called by the backend fetch after every response. */
export function noteBackendResponse(url: string, method: string, ok: boolean) {
  if (ok && isBackendWrite(url, method)) refreshSoon();
}

export function setupAdminFreshness(qc: QueryClient) {
  client = qc;
  qc.getMutationCache().subscribe((event) => {
    if (event.type === 'updated' && event.action.type === 'success') refreshSoon();
  });
}
