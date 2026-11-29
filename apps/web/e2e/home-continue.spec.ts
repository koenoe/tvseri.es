import { expect, type Page, test } from '@playwright/test';

import { setLibraryHint, signInAs, stubFault } from './helpers/session';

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
const failed = (page: Page, title = 'Continue watching') =>
  page.getByRole('alert').filter({ hasText: `${title} didn’t load.` });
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

/** The placeholder, the row; a failure in the placeholder's space, healed on the next visit */
async function lateThenFailed(page: Page) {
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
}

test.describe('at 1440', () => {
  test.use({ viewport: { height: 900, width: 1440 } });

  test.beforeEach(async ({ context }) => {
    await signInAs(context, 'kit');
    await setLibraryHint(context, 'kit', [136315]);
  });

  test('a late answer: the pulsing placeholder, then the row; a failure keeps the space and heals on the next visit', async ({
    page,
  }) => {
    await lateThenFailed(page);
  });

  test('Try again brings the row back after a failure', async ({ page }) => {
    await stubFault('kit', { includes: OVERVIEW, mode: '500', times: 1 });
    await page.goto('/');
    await expect(failed(page)).toBeVisible();
    // Try again refreshes the whole page in one transition: the row comes
    // back once every hole of the page has re-rendered on the server, a
    // page load's work. Right after hydration the page prefetches its links
    // (a dozen RSC renders) and the refresh would queue behind them: click
    // once they are done, and give the refresh a page load's time (on a
    // shared machine it ran up to 5s, the default for one assertion)
    await page.waitForLoadState('networkidle');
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

  test('the profile read failing is a failed row, not a signed-out page', async ({
    page,
  }) => {
    await stubFault('kit', { mode: '500', path: '/me' });
    await page.goto('/');
    await expect(failed(page)).toBeVisible();
    await expect(placeholder(page)).toHaveCount(0);
  });

  test('Because you watched failing is its failed row', async ({ page }) => {
    await stubFault('kit', {
      includes: '/me/home/because-you-watched',
      mode: '500',
    });
    await page.goto('/');
    await expect(row(page)).toBeVisible();
    await expect(failed(page, 'Because you watched')).toBeVisible();
  });
});

test('a phone holds the same space: late, failed, healed', async ({
  context,
  page,
}) => {
  await page.setViewportSize({ height: 844, width: 390 });
  await signInAs(context, 'kit');
  await setLibraryHint(context, 'kit', [136315]);
  await lateThenFailed(page);
});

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
 * A new viewer's Get started read that answers something other than a
 * status (no `steps`) is a failed read: the slot's failed state, as for any
 * other failure of its reads, never a crash of the page.
 */
test('a broken Get started answer is the slot’s failed state', async ({
  context,
  page,
}) => {
  await signInAs(context, 'nina');
  await setLibraryHint(context, 'nina', []);
  await stubFault('nina', {
    body: { hidden: false },
    mode: 'answer',
    path: '/me/get-started',
  });
  await page.goto('/');
  await expect(failed(page)).toBeVisible({ timeout: PAGE_LOAD });
  await expect(page.locator('[data-slot="get-started"]')).toHaveCount(0);
  await expect(topPicks(page)).toBeVisible();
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
  // right under Continue watching
  const order = await page.evaluate(() =>
    [...document.querySelectorAll('[data-slot]')]
      .filter((element) => element.getClientRects().length > 0)
      .filter((element) => !element.parentElement?.closest('[data-slot]'))
      .map((element) => element.getAttribute('data-slot')),
  );
  expect(order.indexOf('this-week')).toBe(order.indexOf('continue') + 1);
});
