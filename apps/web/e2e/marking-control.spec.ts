import { expect, type Locator, type Page, test } from '@playwright/test';

import { formatAirWeekdayDate } from '../src/lib/format/airDate';
import { expectHydrated } from './helpers';
import { CLS_LIMIT, readShifts, SHIFT_OBSERVER } from './helpers/parity';
import {
  answerStates,
  boxOf,
  idOfHref,
  STATES,
  type StateName,
} from './helpers/seriesStates';
import { releaseHeld, signInAs } from './helpers/session';
import { untilStable } from './helpers/viewport';

/**
 * The Watchlist + Seen it control and the watchlist-only toggle. Signed
 * in, the control is a ghost at first paint and streams in already in the
 * viewer's state (the stub's read is held until the ghost has been
 * measured, `answerStates`), in the same box: the row is measured before
 * and after, and the page's layout shift stays at 0. Writes (server actions) are held,
 * so the presses stay optimistic, as on a slow network.
 */

/** What each state draws in the row */
const DRAWN: Readonly<Record<StateName, RegExp>> = {
  finished: /^Finished/,
  new: /^WatchlistSeen it$/,
  // the date comes from the app's own air-date formatter, so the order is decided in one place
  'up-to-date': new RegExp(`^Up to date${formatAirWeekdayDate('2026-11-19')}$`),
  watching: /^Continue S01E043 of 8$/,
  watchlist: /^On watchlist$/,
};

const holdWrites = (page: Page) =>
  page.route('**/*', (route) =>
    route.request().method() === 'POST' &&
    route.request().headers()['next-action']
      ? undefined
      : route.fallback(),
  );

/** The visible row's text: only the shown layer's (the hidden one is `invisible`) */
const shownText = (row: Locator) =>
  row.evaluate((node) =>
    [...node.querySelectorAll('[data-layer]')]
      .filter((layer) => !layer.className.includes('invisible'))
      .map((layer) => layer.textContent)
      .join(''),
  );

/**
 * The browser's own reads agree that `id` is on the watchlist: the library
 * ids and the show's marking state (the stub's profile and show fixtures
 * keep their own lists, so a test that answers the read says the same here,
 * as the API's routes do from one table)
 */
async function onWatchlistInTheTab(page: Page, id: number) {
  await page.route('**/api/me/library-ids', (route) =>
    route.fulfill({
      json: { favorites: [], inProgress: [], watched: [], watchlist: [id] },
    }),
  );
  await page.route(`**/api/me/series/${id}`, (route) =>
    route.fulfill({
      json: {
        fetchedAt: 1,
        seasons: [{ airedEpisodeCount: 8, episodeCount: 8, seasonNumber: 1 }],
        seriesId: id,
        status: {
          isFavorited: false,
          isWatchlisted: true,
          prefs: {
            firstTrackingAnsweredAt: null,
            neverAskBefore: false,
            skipped: [],
          },
        },
        watched: [],
      },
    }),
  );
}

/** The viewer's state for one show, late (the tab's reads agreeing) */
async function lateState(page: Page, kind: StateName, id: number) {
  if (kind === 'watchlist') {
    await onWatchlistInTheTab(page, id);
  }
  await answerStates('alex', { [id]: STATES[kind] }, 'held');
}

/**
 * Loads `path` signed in with the read answering `state` late: the ghost
 * first, then the state in the same box, with nothing moved
 */
async function ghostThenState(
  page: Page,
  path: string,
  scope: string,
  kind: StateName,
) {
  await page.addInitScript(SHIFT_OBSERVER);
  // the document streams until the read lands: look at it as it paints
  await page.goto(path, { waitUntil: 'commit' });
  const loading = page.locator(`${scope} [data-mark-control="loading"]`);
  await expect(loading).toBeVisible();
  // the page around it settled: hydrated (a logo that loaded first
  // releases its held box then), the pictures in
  await expect(page.locator('header [data-viewer-pending]')).toHaveCount(0);
  await page.waitForFunction(
    (css) =>
      [...document.querySelectorAll(`${css} img`)].every(
        (image) => (image as HTMLImageElement).complete,
      ),
    scope,
  );
  await untilStable(() => boxOf(page, `${scope} [data-mark-control]`), {
    message: 'the loading control stops moving',
  });
  await expect(loading).toBeVisible();
  const ghost = await boxOf(page, `${scope} [data-mark-control]`);
  // from here on only the control's arrival can move anything
  await page.evaluate(() => {
    (window as unknown as { __shifts: unknown[] }).__shifts.length = 0;
  });
  // the ghost has been looked at: the viewer's state may come
  await releaseHeld('alex');
  const row = page.locator(`${scope} [data-mark-control="${kind}"]`).last();
  await expect(row).toBeVisible();
  await untilStable(() => boxOf(page, `${scope} [data-mark-control]`), {
    message: 'the control stops moving',
  });
  expect(await boxOf(page, `${scope} [data-mark-control]`)).toEqual(ghost);
  expect(await shownText(row)).toMatch(DRAWN[kind]);
  const { cls, shifts } = await readShifts(page);
  expect(cls, shifts.join('\n')).toBeLessThan(CLS_LIMIT);
  return row;
}

test.describe('the landing’s Start here tile', () => {
  test.use({ viewport: { height: 900, width: 1440 } });
  const TILE = '[data-slot="landing-hero"] article';
  const kind = 'watching';

  test(`${kind}: the ghost, then the state in the same box`, async ({
    context,
    page,
  }) => {
    await signInAs(context, 'alex');
    await page.goto('/theme/dystopia');
    const href = await page.locator(`${TILE} a`).first().getAttribute('href');
    await lateState(page, kind, idOfHref(href));
    const tile = await boxOf(page, TILE);
    await ghostThenState(page, '/theme/dystopia', TILE, kind);
    expect(await boxOf(page, TILE)).toEqual(tile);
  });
});

test.describe('the decade card', () => {
  test.use({ viewport: { height: 900, width: 1440 } });
  const CARD = '[data-slot="decade-card"]';
  const kind = 'new';

  test(`${kind}: the ghost, then the state in the same box, right-aligned`, async ({
    context,
    page,
  }) => {
    await signInAs(context, 'alex');
    await page.goto('/decade/2010s');
    const id = idOfHref(
      await page.locator(`${CARD} a`).first().getAttribute('href'),
    );
    await answerStates('alex', { [id]: STATES[kind] }, 'held');
    const card = await boxOf(page, CARD);
    await ghostThenState(page, '/decade/2010s', CARD, kind);
    expect(await boxOf(page, CARD)).toEqual(card);
  });
});

test.describe('a Premieres ticket', () => {
  test.use({ viewport: { height: 900, width: 1440 } });
  const TICKET = '[data-slot="premieres"] li:first-child article';

  test('the ghost, then On watchlist in the same 36px box; a press removes it with Undo', async ({
    context,
    page,
  }) => {
    await signInAs(context, 'alex');
    await page.goto('/');
    // signed in, the shared row stays hidden in the shell until the viewer's
    // own streams in over it: only the ticket on screen
    const ticket = page.locator(TICKET).filter({ visible: true });
    await ticket.scrollIntoViewIfNeeded();
    const href = await ticket.locator('a').first().getAttribute('href');
    await lateState(page, 'watchlist', idOfHref(href));
    await holdWrites(page);
    await page.goto('/', { waitUntil: 'commit' });
    await ticket.scrollIntoViewIfNeeded();
    const loading = ticket.locator('[data-watchlist-toggle="loading"]');
    await expect(loading).toBeVisible();
    const ghost = await boxOf(page, `${TICKET} [data-watchlist-toggle]`);
    expect(ghost?.height).toBe(36);
    await releaseHeld('alex');
    const on = ticket.locator('[data-watchlist-toggle="on"]');
    await expect(on).toBeVisible();
    expect(await boxOf(page, `${TICKET} [data-watchlist-toggle]`)).toEqual(
      ghost,
    );
    await expect(on.getByRole('button')).toHaveText('On watchlist');
    // the viewer's own row streams in over the shared one, its toggle in its
    // own Suspense boundary as server HTML: React drops a click on a boundary
    // it hasn't hydrated yet, so press it once hydrated
    await expectHydrated(on.getByRole('button'));
    await on.getByRole('button').click();
    await expect(
      page.getByText(/^Removed .+ from your watchlist$/),
    ).toBeVisible();
    await expect(ticket.locator('[data-watchlist-toggle="off"]')).toBeVisible();
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(on).toBeVisible();
  });
});
