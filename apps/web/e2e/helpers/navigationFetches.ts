import type { Page, Request } from '@playwright/test';

/** An RSC render the router asked for to navigate: not a prefetch */
export const isNavigationFetch = (request: Request) => {
  const headers = request.headers();
  return Boolean(headers.rsc) && !('next-router-prefetch' in headers);
};

/**
 * Every document load and RSC navigation fetch the page makes, by URL: what
 * an overlay that lives on the History API alone (the episode modal, the
 * watch-history sheet) must never cause on Back or Forward. Link prefetches
 * (`next-router-prefetch`) are left out: the show page prefetches its
 * visible links (the hero's /genre/drama) on its own schedule, under load
 * as late as the Back, and a prefetch is not a navigation.
 */
export function recordNavigationFetches(page: Page): string[] {
  const fetches: string[] = [];
  page.on('request', (request) => {
    if (request.isNavigationRequest() || isNavigationFetch(request)) {
      fetches.push(request.url());
    }
  });
  return fetches;
}

/**
 * Resolves once the RSC navigation fetch to `pathname` has fully arrived:
 * every hole the destination streams has its content. Start it before the
 * click. Bounded by the test's timeout, not an expectation's 10s: on a
 * loaded machine a profile's stream outlasted that.
 */
export const navigationArrived = async (page: Page, pathname: string) => {
  const response = await page.waitForResponse(
    (candidate) =>
      isNavigationFetch(candidate.request()) &&
      new URL(candidate.url()).pathname === pathname,
  );
  await response.finished();
};
