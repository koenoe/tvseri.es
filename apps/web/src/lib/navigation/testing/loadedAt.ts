import { onTestFinished } from 'vitest';

/**
 * The page loaded at `path` (its Navigation Timing entry, which jsdom
 * lacks) and the URL is now `now`: a soft navigation moved it before an
 * island hydrated. Both are undone when the test ends.
 */
export function loadedAt(path: string, now = path) {
  const before = window.location.pathname;
  const load = { name: `${window.location.origin}${path}` };
  Object.defineProperty(performance, 'getEntriesByType', {
    configurable: true,
    value: () => [load],
  });
  window.history.replaceState(null, '', now);
  onTestFinished(() => {
    Reflect.deleteProperty(performance, 'getEntriesByType');
    window.history.replaceState(null, '', before);
  });
}
