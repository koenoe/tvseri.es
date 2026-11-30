import { expect, type Page, test } from '@playwright/test';

import { answerStates, idOfHref, STATES } from './helpers/seriesStates';
import { releaseHeld, signInAs, stubFault } from './helpers/session';

/**
 * Pick one for me's Watchlist: the shared watchlist-only toggle with the
 * page's read. A ghost at first paint, the viewer's state streamed in (the
 * stub's read answers late), and a pick drawn by a roll takes its state
 * from the same read at once, with no ghost. Which shows are dealt is the
 * plan's (`data/rows.test.ts`).
 */

const PICK = '[data-slot="pick-one"]';

/**
 * The deck on screen: signed in, the shared one stays in the shell, hidden,
 * beside the viewer's own
 */
const shownPick = (page: Page) => page.locator(PICK).filter({ visible: true });

test.describe('Pick one for me', () => {
  test.use({ viewport: { height: 900, width: 1440 } });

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
    await stubFault('alex', {
      body: {
        favorites: [],
        inProgress: [],
        watched: [],
        watchlist: rest,
      },
      mode: 'answer',
      path: '/me/library-ids',
    });
    await page.goto('/', { waitUntil: 'commit' });
    await shownPick(page).scrollIntoViewIfNeeded();
    const loading = shownPick(page).locator(
      '[data-watchlist-toggle="loading"]',
    );
    await expect(loading).toBeVisible();
    await releaseHeld('alex');
    const off = shownPick(page).locator('[data-watchlist-toggle="off"]');
    await expect(off).toBeVisible();
    await expect(off.getByRole('button')).toHaveText('Watchlist');
    // a roll lands on a card the read put on the watchlist
    await page.getByRole('button', { name: 'Roll again' }).click();
    const on = shownPick(page).locator('[data-watchlist-toggle="on"]');
    await expect(on).toBeVisible();
    await expect(on.getByRole('button')).toHaveText('On watchlist');
    await expect(loading).toHaveCount(0);
  });
});
