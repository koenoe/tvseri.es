import { open } from './helpers';
import { signInAs } from './helpers/session';
import { expect, type Page, test } from './helpers/test';
import { untilStable } from './helpers/viewport';

/**
 * Bug (Vercel logs, Dec 2026): a link to a URL its route didn't prerender,
 * on a route that prerenders some URLs, gets the route's fallback shell as
 * its segment prefetch, flagged as one the server will upgrade. Next
 * re-requests it every 2s, up to 3 times (`retryUpgradeableFallbackPrefetch`),
 * and Vercel never upgrades the `.segments` copies, so every such prefetch
 * cost up to 4 requests: `/genre/drama` 237 of 358 in a day, while the
 * prerendered `/genre/crime` had 1 of 33. A route now prerenders all of its
 * URLs or none (`everyLanding`): genre, decade and Duration all, theme,
 * network, country, language and Stats none (each URL renders per request
 * into the route's shell), so there's no fallback to upgrade. Prerendering
 * every landing took the production build's static generation from 6
 * seconds to 3.6 minutes of API reads. The rig never upgrades a fallback
 * (the testing API keeps shells deterministic), so a fallback-served URL
 * shows all its retries here.
 */

/** Next's wait before it asks for a fallback again (`FALLBACK_RETRY_DELAY_MS`) */
const RETRY_DELAY_MS = 2000;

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
 * Waits until each kind of `path` has a page segment prefetched, then until
 * no prefetch has been sent for longer than Next waits before a retry, and
 * returns the segments asked for more than once.
 */
async function repeatedSegments(
  counts: ReadonlyMap<string, number>,
  path: RegExp,
  kinds: number,
) {
  const pages = () =>
    new Set(
      [...counts.keys()]
        .filter((key) => key.endsWith('__PAGE__'))
        .map((key) => path.exec(key)?.[1])
        .filter(Boolean),
    ).size;
  await expect.poll(pages).toBe(kinds);
  await untilStable(async () => [...counts.values()], {
    message: 'the page kept prefetching',
    quietMs: RETRY_DELAY_MS + 500,
    timeout: 20_000,
  });
  return [...counts].filter(
    ([key, count]) => path.test(key.split(' ')[0] ?? '') && count > 1,
  );
}

test.describe('the hub', () => {
  // the whole hub in view at once: a prefetch whose link leaves the view is
  // cancelled, and its retries with it
  test.use({ viewport: { height: 6000, width: 1280 } });

  test('prefetches each landing once per segment', async ({ page }) => {
    const counts = countSegmentPrefetches(page);
    await open(page, '/discover');
    const landing = /^\/(genre|theme|network|decade|country|language)\//;
    expect(await repeatedSegments(counts, landing, 6)).toEqual([]);
  });
});

for (const index of ['/country', '/language']) {
  test(`${index} prefetches its landings once per segment`, async ({
    page,
  }) => {
    const counts = countSegmentPrefetches(page);
    await open(page, index);
    const landing = new RegExp(`^(${index})/`);
    expect(await repeatedSegments(counts, landing, 1)).toEqual([]);
  });
}

test('a profile prefetches its Stats once per segment', async ({
  context,
  page,
}) => {
  await signInAs(context, 'alex');
  const counts = countSegmentPrefetches(page);
  await open(page, '/u/alex');
  const stats = /^\/u\/alex\/(stats)\//;
  expect(await repeatedSegments(counts, stats, 1)).toEqual([]);
});
