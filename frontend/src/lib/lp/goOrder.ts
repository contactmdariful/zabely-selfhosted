/** Scrolls to the order form of the landing page. */
export function goOrder() {
  document.getElementById('order')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
