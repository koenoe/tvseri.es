// biome-ignore lint/style/noRestrictedImports: the one place that extends Playwright's own `test`
import { type BrowserContext, test as base } from '@playwright/test';

export * from '@playwright/test';

/**
 * The rig's one rule for every context: the fixtures' TMDB-shaped image
 * URLs (so the CSP and the TMDB loader treat them as the real thing) are
 * answered here with TMDB's own 404 for a file it doesn't have, instead of
 * going out to TMDB, which made a run depend on the network and hang on it.
 * A spec that needs an image to load answers it itself (`context.route`,
 * `helpers/png.ts`): later routes run first. The `test` below does it for
 * its own context; a context a spec opens itself calls this.
 */
export const answerTmdbImages = (context: BrowserContext) =>
  context.route('https://image.tmdb.org/**', (route) =>
    route.fulfill({ body: '', contentType: 'text/html', status: 404 }),
  );

/** Playwright's `test`, its context answering TMDB's images (`answerTmdbImages`) */
export const test = base.extend<{ localImages: undefined }>({
  localImages: [
    async ({ context }, use) => {
      await answerTmdbImages(context);
      await use(undefined);
    },
    { auto: true },
  ],
});
