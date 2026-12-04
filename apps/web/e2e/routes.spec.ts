import { expect, test } from './helpers/test';

// The root `[id]` route must never swallow a reserved first segment
// (833df8203: /settings/services sat on the series skeleton as show
// "settings"), and no 404 rewrite may swallow a real page (df5c3d609: the
// reserved-segment rewrite sent /sign-in/error to the static 404).
// (`/settings/*` needs a viewer: settings.spec.ts checks it isn't swallowed.)
const OWN_ROUTES: ReadonlyArray<readonly [url: string, testId: string]> = [
  ['/', 'route-home'],
  ['/discover', 'route-discover'],
  // the landing template's crumb (the placeholder's test id went with it)
  ['/genre/crime', 'landing-crumb'],
  // a stub fixture user: an unknown one is the 404 (the year renders in a Suspense child)
  ['/u/lena/stats/2026', 'route-stats'],
  ['/person/17419', 'route-person'],
  ['/1396/breaking-bad', 'route-show'],
  ['/privacy', 'route-privacy'],
  ['/extension', 'route-extension'],
];

// Signed out, a profile is its own 401, not the root [id] route; the
// Library tab renders its default shelf at its own URL, no redirect, and
// each shelf its own (the newest ones included)
const PROFILE_ROUTES = [
  '/u/avery',
  '/u/avery/library',
  '/u/avery/library/up-to-date',
  '/u/avery/library/snoozed',
];

test('every reserved first segment renders its own route', async ({
  page,
  request,
}) => {
  for (const [url, testId] of OWN_ROUTES) {
    const response = await page.goto(url);
    expect.soft(response?.status(), url).toBe(200);
    // While the page streams in, the suspended fallback and the real
    // content are in the DOM together: count 1 is the settled page
    // (and a duplicate that stayed would fail here).
    const route = page.getByTestId(testId);
    await expect.soft(route, url).toHaveCount(1);
    await expect.soft(route, url).toBeVisible();
  }
  for (const url of PROFILE_ROUTES) {
    const response = await page.goto(url);
    expect.soft(response?.status(), url).toBe(200);
    expect.soft(page.url(), url).toMatch(new RegExp(`${url}$`));
    await expect
      .soft(
        page.getByRole('heading', {
          name: /Sign in to see @avery’s profile/,
        }),
        url,
      )
      .toBeVisible();
  }
  // a file at the root passes the non-numeric 404 rewrite
  const robots = await request.get('/robots.txt');
  expect.soft(robots.status(), '/robots.txt').toBe(200);
  expect.soft(await robots.text(), '/robots.txt').toContain('Disallow: /');
});

// Non-numeric first segments serve the static 404 (no function run). A
// request is enough: the static 404 is whole in its HTML.
const STATIC_404 = [
  '/abc',
  '/abc/def',
  '/tv/abc',
  '/track/abc',
  '/12ab',
  '/person/abc',
  // ids longer than any TMDB id, Stats years without a page
  '/123456789',
  '/99999999999/some-slug',
  '/person/123456789',
  '/u/nina/stats/2099',
  // a Library shelf that isn't one, or anything below a shelf
  '/u/nina/library/junk',
  '/u/nina/library/watching/x',
  '/u/nina/library/snoozed/x',
];

// A landing slug that isn't one is the same static 404 (one rewrite per
// landing type, lib/routing/landingNotFound.ts), not a page that runs.
const LANDING_404 = [
  '/genre/not-a-genre',
  '/theme/constructor',
  '/network/not-a-network',
  '/country/zz',
  '/decade/2015s',
  '/language/zz',
];

test('junk segments and slugs are the static 404, never a route', async ({
  request,
}) => {
  for (const url of [...STATIC_404, ...LANDING_404]) {
    const response = await request.get(url);
    expect.soft(response.status(), url).toBe(404);
    const html = await response.text();
    expect.soft(html, url).toContain('<h1');
    expect.soft(html, url).not.toMatch(/data-testid="(route-|landing-crumb)/);
  }
});
