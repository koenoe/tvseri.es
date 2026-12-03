import type { Page, Request } from '@playwright/test';

/**
 * The page's own segment in a segment prefetch: Next 16 names it in
 * `next-router-segment-prefetch`, `/_tree` first and then one request per
 * segment, ending in `__PAGE__` (a parallel slot's page carries an `@`)
 */
const isPageSegment = (request: Request) => {
  const segment = request.headers()['next-router-segment-prefetch'] ?? '';
  return segment.endsWith('/__PAGE__') && !segment.includes('/@');
};

/**
 * Resolves once a router prefetch of the page segment whose pathname passes
 * `matches` has fully arrived. Start it before the page loads. The first
 * prefetch response for a path is only its route tree (`/_tree`); a lock
 * taken then caught the page segment still in flight, and the tap's
 * navigation never committed (run 46995449495).
 */
export const prefetched = async (
  page: Page,
  matches: (pathname: string) => boolean,
) => {
  const response = await page.waitForResponse(
    (candidate) =>
      matches(new URL(candidate.url()).pathname) &&
      isPageSegment(candidate.request()),
  );
  await response.finished();
};
