import { watchRequests } from './helpers/network';
import { setLibraryHint, signInAs, stubFault } from './helpers/session';
import { expect, type Page, test } from './helpers/test';

/**
 * Continue watching always ends in one state: its content; nothing,
 * when the viewer truly has nothing in progress; or the failed row in the
 * space its placeholder held, with Try again. Never a held space that
 * closes on a failure, never a skeleton that waits forever. `kit` is
 * partway through The Bear (stub viewer), a member on this browser.
 */

const OVERVIEW = '/me/overview';
const EMPTY_OVERVIEW = {
  almostDone: { closest: null, items: [] },
  catchingUp: [],
  comingUp: [],
  outNow: [],
  paused: [],
  upNext: [],
};

/** A full server render of Home under load (a refresh, a reload) */
const PAGE_LOAD = 15_000;

const placeholder = (page: Page) =>
  page.locator('[data-placeholder="continue"]');
const row = (page: Page) => page.locator('[data-slot="continue"]');
const topPicks = (page: Page) =>
  page.getByRole('heading', { name: /^Top Picks/ });
const failed = (page: Page) =>
  page.getByRole('alert').filter({ hasText: 'Continue watching didn’t load.' });
/**
 * Top Picks' title: where the page below the row starts, once the stream has
 * swapped the loaded row in. Its skeleton draws the same title (one heading
 * either way, as the loaded row waits in a hidden segment), and the swap
 * detaches it mid-measure: wait for the skeleton to be gone first.
 */
const below = async (page: Page) => {
  await expect(page.locator('[data-placeholder="top-picks"]')).toHaveCount(0);
  const title = topPicks(page);
  await expect(title).toHaveCount(1);
  return (await title.boundingBox())?.y ?? Number.NaN;
};

test.describe('at 1440', () => {
  test.use({ viewport: { height: 900, width: 1440 } });

  test.beforeEach(async ({ context }) => {
    await signInAs(context, 'kit');
    await setLibraryHint(context, 'kit', [136315]);
  });

  // a failed profile read closed the held space, and the failed row was
  // shorter than its placeholder
  test('a late answer: the pulsing placeholder, then the row; a failure keeps the space and heals on the next visit', async ({
    page,
  }) => {
    await stubFault('kit', {
      delayMs: 2500,
      includes: OVERVIEW,
      mode: 'slow',
      times: 1,
    });
    // not the load event: it comes after the stream, with the row
    await page.goto('/', { waitUntil: 'commit' });
    await expect(placeholder(page)).toBeVisible();
    await expect(placeholder(page).locator('.animate-ghost')).toHaveCount(1);
    const held = await below(page);
    // (the loaded row's height follows kit's lane; placeholders-home.spec.ts
    // checks the placeholder against a typical row)
    await expect(row(page)).toBeVisible();

    await stubFault('kit', { includes: OVERVIEW, mode: '500', times: 1 });
    await page.reload();
    await expect(failed(page)).toBeVisible();
    await expect(row(page)).toHaveCount(0);
    // the failed row takes the placeholder's space: nothing below moves
    expect(await below(page)).toBe(held);

    // no cache keeps the failure: the next visit reads again
    await page.reload();
    await expect(row(page)).toBeVisible();
  });

  test('Try again brings the row back after a failure', async ({ page }) => {
    await stubFault('kit', { includes: OVERVIEW, mode: '500', times: 1 });
    const fetches = watchRequests(page);
    await page.goto('/');
    await expect(failed(page)).toBeVisible();
    // Try again refreshes the whole page in one transition: the row comes
    // back once every hole of the page has re-rendered on the server, a
    // page load's work. Right after hydration the page prefetches its links
    // (a dozen RSC renders) and the refresh would queue behind them: click
    // once they are done, and give the refresh a page load's time (on a
    // shared machine it ran up to 5s, the default for one assertion)
    await fetches.settled();
    await failed(page).getByRole('button', { name: 'Try again' }).click();
    await expect(row(page)).toBeVisible({ timeout: PAGE_LOAD });
    await expect(failed(page)).toHaveCount(0);
  });

  test('nothing in progress: no row and no held space', async ({ page }) => {
    await stubFault('kit', {
      body: EMPTY_OVERVIEW,
      includes: OVERVIEW,
      mode: 'answer',
    });
    await page.goto('/');
    await expect(topPicks(page)).toHaveCount(1);
    await expect(topPicks(page)).toBeVisible();
    await expect(row(page)).toHaveCount(0);
    await expect(placeholder(page)).toHaveCount(0);
    await expect(failed(page)).toHaveCount(0);
  });

  // it closed the held space, as if signed out
  test('the profile read failing is a failed row, not a signed-out page', async ({
    page,
  }) => {
    await stubFault('kit', { mode: '500', path: '/me' });
    await page.goto('/');
    await expect(failed(page)).toBeVisible();
    await expect(placeholder(page)).toHaveCount(0);
  });
});

// The row waited forever on a read that never answered. Home's one hang
// check: `outage-pages.spec.ts` fails reads with a 500
test('a read that hangs past the timeout ends in the failed row', async ({
  context,
  page,
}) => {
  test.setTimeout(60_000);
  await signInAs(context, 'kit');
  await setLibraryHint(context, 'kit', [136315]);
  await stubFault('kit', { includes: OVERVIEW, mode: 'hang' });
  await page.goto('/', { waitUntil: 'commit' });
  await expect(placeholder(page)).toBeVisible();
  await expect(failed(page)).toBeVisible({ timeout: 20_000 });
});

/**
 * This week for you, under Continue watching: alex's airings of the next
 * seven days from the overview's Coming up (the stub's dates follow the
 * clock): The Rings of Power in 2 days, The Chosen and Dexter: Resurrection
 * in 6; The Gilded Age's finale in 20 days waits for the calendar
 */
test('This week for you: your airings of the week under Continue watching, with the Calendar link', async ({
  context,
  page,
}) => {
  await page.goto('/');
  await expect(topPicks(page)).toBeVisible();
  // signed out: no row and no held space
  await expect(
    page.getByRole('region', { name: 'This week for you' }),
  ).toHaveCount(0);
  await expect(
    page.locator('[data-placeholder="this-week"]').filter({ visible: true }),
  ).toHaveCount(0);

  await signInAs(context, 'alex');
  await page.goto('/');
  const week = page.getByRole('region', { name: 'This week for you' });
  const tickets = week.getByRole('listitem');
  await expect(tickets).toHaveCount(3);
  await expect(tickets.first()).toContainText('The Rings of Power');
  // the countdown stub: 2 above DAYS
  await expect(tickets.first()).toContainText(/^2\s*Days/i);
  await expect(week).not.toContainText('The Gilded Age');
  await expect(week.getByRole('link', { name: 'Calendar' })).toHaveAttribute(
    'href',
    '/u/alex/calendar',
  );
  // right under Continue watching, which streams in on its own: read once
  // it has (read before, it wasn't in the order yet)
  const slotAfterContinue = () =>
    page.evaluate(() => {
      const order = [...document.querySelectorAll('[data-slot]')]
        .filter((element) => element.getClientRects().length > 0)
        .filter((element) => !element.parentElement?.closest('[data-slot]'))
        .map((element) => element.getAttribute('data-slot'));
      const at = order.indexOf('continue');
      return at === -1 ? null : order[at + 1];
    });
  await expect.poll(slotAfterContinue).toBe('this-week');
});
