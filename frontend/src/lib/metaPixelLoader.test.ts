import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { scheduleMetaPixelLoad } from './metaPixelLoader';

describe('Meta script scheduling', () => {
  let state: DocumentReadyState;
  let frames: FrameRequestCallback[];
  let idle: IdleRequestCallback | undefined;
  beforeEach(() => {
    vi.useFakeTimers(); state = 'loading'; frames = []; idle = undefined;
    vi.spyOn(document, 'readyState', 'get').mockImplementation(() => state);
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(cb => { frames.push(cb); return frames.length; });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
    vi.stubGlobal('requestIdleCallback', vi.fn((cb: IdleRequestCallback) => { idle = cb; return 1; }));
    vi.stubGlobal('cancelIdleCallback', vi.fn());
  });
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers(); });
  const paint = () => { frames.shift()?.(0); frames.shift()?.(16); };
  const runIdle = () => idle?.({ didTimeout: false, timeRemaining: () => 10 });

  it('does not download before load, two paint frames and idle', () => {
    const load = vi.fn(async () => {});
    scheduleMetaPixelLoad(load);
    vi.advanceTimersByTime(60000);
    expect(load).not.toHaveBeenCalled();
    window.dispatchEvent(new Event('load'));
    frames.shift()?.(0); expect(load).not.toHaveBeenCalled();
    frames.shift()?.(16); expect(load).not.toHaveBeenCalled();
    expect(window.requestIdleCallback).toHaveBeenCalledWith(expect.any(Function), { timeout: 3000 });
    runIdle(); expect(load).toHaveBeenCalledTimes(1);
  });
  it('also schedules after paint when the page has already loaded', () => {
    state = 'complete'; const load = vi.fn(async () => {});
    scheduleMetaPixelLoad(load); paint(); runIdle();
    expect(load).toHaveBeenCalledTimes(1);
  });
  it('cancels a pending download when consent changes before idle', () => {
    state = 'complete'; const load = vi.fn(async () => {});
    const cancel = scheduleMetaPixelLoad(load); paint(); cancel(); runIdle();
    expect(load).not.toHaveBeenCalled();
    expect(window.cancelIdleCallback).toHaveBeenCalledWith(1);
  });
  it('cancels before load and does not leave a load listener', () => {
    const load = vi.fn(async () => {}); scheduleMetaPixelLoad(load)();
    window.dispatchEvent(new Event('load')); paint(); runIdle();
    expect(load).not.toHaveBeenCalled();
    expect(frames).toHaveLength(0);
  });
  it('uses a bounded fallback on browsers without idle callbacks', () => {
    state = 'complete'; vi.stubGlobal('requestIdleCallback', undefined);
    const load = vi.fn(async () => {}); scheduleMetaPixelLoad(load); paint();
    vi.advanceTimersByTime(999); expect(load).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1); expect(load).toHaveBeenCalledTimes(1);
  });
});