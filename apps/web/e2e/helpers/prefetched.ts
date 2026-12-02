import type { Page } from '@playwright/test';

/**
 * Resolves once a router prefetch whose pathname passes `matches` has
 * answered. Start it before the page loads: `instant()` blocks the network,
 * so a link tapped before its prefetch landed has no shell to commit and
 * the navigation waits for a release that never comes.
 */
export const prefetched = (
  page: Page,
  matches: (pathname: string) => boolean,
) =>
  page.waitForResponse(
    (response) =>
      matches(new URL(response.url()).pathname) &&
      'next-router-prefetch' in response.request().headers(),
  );
