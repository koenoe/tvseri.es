import { test as base } from '@playwright/test';

export * from '@playwright/test';

/**
 * Playwright's `test` with the rig's one rule for every context: the
 * fixtures' TMDB-shaped image URLs (so the CSP and the TMDB loader treat
 * them as the real thing) are answered here with TMDB's own 404 for a file
 * it doesn't have, instead of going out to TMDB, which made a run depend on
 * the network and hang on it. A spec that needs an image to load answers it
 * itself (`context.route`, `helpers/png.ts`): later routes run first.
 */
export const test = base.extend<{ localImages: undefined }>({
  localImages: [
    async ({ context }, use) => {
      await context.route('https://image.tmdb.org/**', (route) =>
        route.fulfill({ body: '', contentType: 'text/html', status: 404 }),
      );
      await use(undefined);
    },
    { auto: true },
  ],
});
