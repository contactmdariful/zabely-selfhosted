/** Queueing events is immediate; only the third-party download waits for paint/idle. */
export function scheduleMetaPixelLoad(load: () => Promise<void>): () => void {
  let cancelled = false;
  let frame: number | undefined;
  let idle: number | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const run = () => { if (!cancelled) void load(); };
  const afterLoad = () => {
    frame = window.requestAnimationFrame(() => {
      frame = window.requestAnimationFrame(() => {
        if (cancelled) return;
        if (typeof window.requestIdleCallback === 'function') {
          idle = window.requestIdleCallback(run, { timeout: 3000 });
        } else {
          timer = setTimeout(run, 1000);
        }
      });
    });
  };
  if (document.readyState === 'complete') afterLoad();
  else window.addEventListener('load', afterLoad, { once: true });
  return () => {
    cancelled = true;
    window.removeEventListener('load', afterLoad);
    if (frame !== undefined) window.cancelAnimationFrame(frame);
    if (idle !== undefined) window.cancelIdleCallback(idle);
    if (timer !== undefined) clearTimeout(timer);
  };
}