import { expect, type Page, test } from '@playwright/test';

import { answerStates, boxOf, idOfHref, STATES } from './helpers/seriesStates';
import { failRead, releaseHeld, signInAs, stubFault } from './helpers/session';
import { TOP_RATED } from './stub-api/fixtures/__top-rated.ts';

/**
 * Pick one for me's Watchlist: the shared watchlist-only toggle with the
 * page's read. A ghost at first paint, the viewer's state streamed in the
 * same box (the stub's read answers late), and a pick drawn by a roll takes
 * its state from the same read at once, with no ghost.
 */

const PICK = '[data-slot="pick-one"]';

/**
 * The deck on screen: signed in, the shared one stays in the shell, hidden,
 * beside the viewer's own
 */
const shownPick = (page: Page) => page.locator(PICK).filter({ visible: true });

/** The shows the deck's cards open (the first is the pick) */
const deckIds = async (page: Page) => {
  const hrefs = await shownPick(page)
    .locator('[aria-hidden="true"] a[href]')
    .evaluateAll((links) =>
      links
        // not the pick fading out after a deal or a roll (inert, aria-hidden)
        .filter((link) => !link.closest('[inert]'))
        .map((link) => link.getAttribute('href')),
    );
  return hrefs.map(idOfHref);
};

/** The viewer's library answers with these lists (the server deals from it) */
const answerLibrary = (
  lists: Readonly<{
    inProgress?: number[];
    watched?: number[];
    watchlist?: number[];
  }>,
) =>
  stubFault('alex', {
    body: {
      favorites: [],
      inProgress: lists.inProgress ?? [],
      watched: lists.watched ?? [],
      watchlist: lists.watchlist ?? [],
    },
    mode: 'answer',
    path: '/me/library-ids',
  });

test.describe('Pick one for me', () => {
  test.use({ viewport: { height: 900, width: 1440 } });
  const TOGGLE = `${PICK} [data-watchlist-toggle]`;

  test('the ghost, then the streamed state; a rolled pick draws its own at once', async ({
    context,
    page,
  }) => {
    await signInAs(context, 'alex');
    await page.goto('/');
    const section = shownPick(page);
    await section.scrollIntoViewIfNeeded();
    // the deck's cards link to their shows; the first is the first pick
    const hrefs = await section.locator('a[href]').evaluateAll((links) =>
      links
        // not the pick fading out after a deal or a roll (inert, aria-hidden)
        .filter((link) => !link.closest('[inert]'))
        .map((link) => link.getAttribute('href')),
    );
    const ids = [...new Set(hrefs.map(idOfHref))];
    const [first, ...rest] = ids;
    expect(rest.length).toBeGreaterThan(0);
    // the first pick is new to alex, every other card on the watchlist
    await answerStates(
      'alex',
      {
        [first as number]: STATES.new,
        ...Object.fromEntries(rest.map((id) => [id, STATES.watchlist])),
      },
      'held',
    );
    // the library agrees (as in `onWatchlistInTheTab`); a watchlist show
    // not started stays in the deal
    await answerLibrary({ watchlist: rest as number[] });
    await page.goto('/', { waitUntil: 'commit' });
    await shownPick(page).scrollIntoViewIfNeeded();
    const loading = shownPick(page).locator(
      '[data-watchlist-toggle="loading"]',
    );
    await expect(loading).toBeVisible();
    const ghost = await boxOf(page, TOGGLE);
    await releaseHeld('alex');
    const off = shownPick(page).locator('[data-watchlist-toggle="off"]');
    await expect(off).toBeVisible();
    expect(await boxOf(page, TOGGLE)).toEqual(ghost);
    await expect(off.getByRole('button')).toHaveText('Watchlist');
    // a roll lands on a card the read put on the watchlist
    await page.getByRole('button', { name: 'Roll again' }).click();
    const on = shownPick(page).locator('[data-watchlist-toggle="on"]');
    await expect(on).toBeVisible();
    await expect(on.getByRole('button')).toHaveText('On watchlist');
    await expect(loading).toHaveCount(0);
  });
});

/**
 * A signed-in viewer is dealt only shows new to them, on the server: never
 * one they have started, finished or are up to date with (their library's
 * in progress and watched), refilled from further down the day's pool;
 * rolls land on dealt cards only. One new show left: no Roll again; none:
 * no block.
 */
test.describe('Pick one for me deals new shows', () => {
  test.use({ viewport: { height: 900, width: 1440 } });
  // the pick on show, not the one fading out (inert) after a roll
  const TITLE = ':not([inert]) > h3 a';

  const daySeven = async (page: Page) => {
    await page.goto('/');
    await shownPick(page).scrollIntoViewIfNeeded();
    const seven = await deckIds(page);
    expect(seven).toHaveLength(7);
    return seven;
  };

  test('started and finished shows are never dealt, after rolls too', async ({
    context,
    page,
  }) => {
    const seven = await daySeven(page);
    const started = [seven[0], seven[3]] as number[];
    const finished = [seven[5]] as number[];
    const seen = new Set([...started, ...finished]);
    await signInAs(context, 'alex');
    await answerLibrary({ inProgress: started, watched: finished });
    await page.goto('/');
    const section = shownPick(page);
    await section.scrollIntoViewIfNeeded();
    await expect(section).toBeVisible();
    const dealt = await deckIds(page);
    expect(dealt).toHaveLength(7);
    expect(dealt.filter((id) => seen.has(id))).toEqual([]);
    // the rest of the day's seven stay, in order, the reserve fills in
    expect(dealt.slice(0, 4)).toEqual(seven.filter((id) => !seen.has(id)));
    const title = shownPick(page).locator(TITLE);
    const rollAgain = page.getByRole('button', { name: 'Roll again' });
    for (let roll = 0; roll < 8; roll += 1) {
      const before = (await title.textContent()) ?? '';
      // Roll again is aria-disabled while a roll settles: click until one lands
      await expect(async () => {
        await rollAgain.click();
        await expect(title).not.toHaveText(before, { timeout: 600 });
      }).toPass();
      const id = idOfHref(await title.getAttribute('href'));
      expect(dealt).toContain(id);
      expect(seen.has(id)).toBe(false);
    }
  });

  test('one new show left: no Roll again', async ({ context, page }) => {
    const seven = await daySeven(page);
    const left = seven[2] as number;
    const everything = TOP_RATED.map((series) => series.id);
    await signInAs(context, 'alex');
    await answerLibrary({ watched: everything.filter((id) => id !== left) });
    await page.goto('/');
    await shownPick(page).scrollIntoViewIfNeeded();
    await expect(shownPick(page)).toBeVisible();
    expect(await deckIds(page)).toEqual([left]);
    expect(
      idOfHref(await shownPick(page).locator(TITLE).getAttribute('href')),
    ).toBe(left);
    await expect(
      shownPick(page).getByRole('button', { name: 'Roll again' }),
    ).toHaveCount(0);
  });

  test('no new show left: no block', async ({ context, page }) => {
    await signInAs(context, 'alex');
    await answerLibrary({ watched: TOP_RATED.map((series) => series.id) });
    await page.goto('/');
    await page.getByTestId('route-home').waitFor();
    // the deck's placeholder goes once the viewer's rows stream in, and no card comes
    await expect(page.locator('[data-placeholder="pick-one"]')).toHaveCount(0);
    await expect(shownPick(page)).toHaveCount(0);
  });

  test('a library read that fails deals the day’s seven, not a placeholder', async ({
    context,
    page,
  }) => {
    const seven = await daySeven(page);
    await signInAs(context, 'alex');
    await failRead('alex', '/me/library-ids');
    await page.goto('/');
    await page.getByTestId('route-home').waitFor();
    await expect(page.locator('[data-placeholder="pick-one"]')).toHaveCount(0);
    await shownPick(page).scrollIntoViewIfNeeded();
    await expect(shownPick(page)).toBeVisible();
    expect(await deckIds(page)).toEqual(seven);
  });
});
