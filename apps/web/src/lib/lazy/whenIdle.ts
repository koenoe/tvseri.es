type IdleOptions = Readonly<{
  /** Runs the task after this long even when the browser never idles (ms) */
  timeout?: number;
  /** The wait where `requestIdleCallback` is missing (Safari), in ms */
  fallbackDelay?: number;
}>;

/**
 * A chunk preloaded after the page loads: at most 4 s in, 1.5 s where idle
 * callbacks are missing (search, the toast, the admin tray)
 */
export const IDLE_PRELOAD = { fallbackDelay: 1500, timeout: 4000 } as const;

/**
 * Runs a task once the browser is idle (a chunk to preload, a prefetch), on
 * a timer where `requestIdleCallback` is missing. Browser only. Returns the
 * cancel, so an effect can return it as its cleanup.
 */
export default function whenIdle(
  task: () => void,
  { fallbackDelay, timeout }: IdleOptions = {},
): () => void {
  if (typeof window.requestIdleCallback === 'function') {
    const options = timeout === undefined ? undefined : { timeout };
    const handle = window.requestIdleCallback(() => task(), options);
    return () => window.cancelIdleCallback(handle);
  }
  const timer = window.setTimeout(task, fallbackDelay);
  return () => window.clearTimeout(timer);
}
