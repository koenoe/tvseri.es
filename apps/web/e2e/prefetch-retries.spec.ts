import { open } from './helpers';
import { signInAs } from './helpers/session';
import { type BrowserContext, expect, type Page, test } from './helpers/test';

/**
 * Bug (Vercel logs, Dec 2026): a link to a URL its route didn't prerender
 * gets the route's fallback shell as its segment prefetch, flagged as one
 * the server will upgrade. Next re-requests it every 2s, up to 3 times
 * (`retryUpgradeableFallbackPrefetch`), and Vercel never upgrades the
 * `.segments` copies, so every such prefetch cost up to 4 requests:
 * `/genre/drama` 237 of 358 in a day, while the prerendered `/genre/crime`
 * had 1 of 33. Genre, theme, network and decade now prerender every slug
 * (`everyLanding`), and Stats has no seed, so no fallback to upgrade. The
 * rig never upgrades a fallback (the testing API keeps shells
 * deterministic), so a fallback-served URL always shows its three retries
 * here.
 */

/** Next's retries of a fallback prefetch (`MAX_FALLBACK_RETRIES`) */
const FALLBACK_RETRIES = 3;

/** Segment prefetches per `pathname segment`, from now on */
function countSegmentPrefetches(page: Page) {
  const counts = new Map<string, number>();
  page.on('request', (request) => {
    const segment = request.headers()['next-router-segment-prefetch'];
    if (segment) {
      const key = `${new URL(request.url()).pathname} ${segment}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  });
  return counts;
}

/**
 * The control: `/country` links countries that still render on demand (only
 * `gb` prerenders), so its first chip's page segment is a fallback and is
 * retried. Once all its retries are in, any retry of a prefetch made before
 * it would have been sent too: the wait is for that state, not a time.
 */
async function waitForControlRetries(context: BrowserContext) {
  const control = await context.newPage();
  const counts = countSegmentPrefetches(control);
  await control.goto('/country');
  await expect
    .poll(
      () =>
        Math.max(
          0,
          ...[...counts]
            .filter(
              ([key]) =>
                key.startsWith('/country/') && key.endsWith('__PAGE__'),
            )
            .map(([, count]) => count),
        ),
      {
        message: 'the control’s fallback prefetch was retried',
        timeout: 20_000,
      },
    )
    .toBe(1 + FALLBACK_RETRIES);
  await control.close();
}

const requestedMoreThanOnce = (
  counts: ReadonlyMap<string, number>,
  path: RegExp,
) =>
  [...counts].filter(
    ([key, count]) => path.test(key.split(' ')[0] ?? '') && count > 1,
  );

test.describe('the hub', () => {
  // the whole hub in view at once: a prefetch whose link leaves the view is
  // cancelled, and its retries with it
  test.use({ viewport: { height: 6000, width: 1280 } });

  test('prefetches each landing once per segment', async ({
    context,
    page,
  }) => {
    const counts = countSegmentPrefetches(page);
    await open(page, '/discover');
    const landing = /^\/(genre|theme|network|decade)\//;
    // the first landing in view of each kind fetches its page segment
    await expect
      .poll(
        () =>
          new Set(
            [...counts.keys()]
              .filter((key) => key.endsWith('__PAGE__'))
              .map((key) => landing.exec(key)?.[1])
              .filter(Boolean),
          ).size,
      )
      .toBe(4);
    await waitForControlRetries(context);
    expect(requestedMoreThanOnce(counts, landing)).toEqual([]);
  });
});

test('a profile prefetches its Stats once per segment', async ({
  context,
  page,
}) => {
  await signInAs(context, 'alex');
  const counts = countSegmentPrefetches(page);
  await open(page, '/u/alex');
  const stats = /^\/u\/alex\/stats\//;
  await expect
    .poll(() =>
      [...counts.keys()].some(
        (key) => stats.test(key) && key.endsWith('__PAGE__'),
      ),
    )
    .toBe(true);
  await waitForControlRetries(context);
  expect(requestedMoreThanOnce(counts, stats)).toEqual([]);
});
