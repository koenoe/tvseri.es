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
 * `matches` has fully arrived (the first response for a path is only its
 * route tree, `/_tree`). Start it before the page loads. With the segment
 * cached, a tap under `instant()`'s lock sends no segment request of its
 * own. Without it the tap fetches the segment then; that recovers from one
 * that failed before the lock or was in flight at it, but if the tap's own
 * request fails the navigation can't commit until the release
 * (`helpers/instant.ts` fails the test then, naming it).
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
