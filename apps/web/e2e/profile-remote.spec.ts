import { signInAs } from './helpers/session';
import { expect, type Page, test } from './helpers/test';

/**
 * The ⋯ Remote on every profile surface that has one, signed in as the stub's
 * `alex`: it opens (it once threw inside the strict LazyMotion wrapper and
 * took the block or the page down), and Stop watching / Snooze leave
 * the page as it should be.
 */

/** Console errors from Motion's strict mode, or anything that unmounts the page */
function watchForCrashes(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (
      message.type() === 'error' &&
      /LazyMotion|motion/i.test(message.text())
    ) {
      errors.push(message.text());
    }
  });
  return errors;
}

/** The library grid's tiles: the list items that carry a ⋯ Remote */
const libraryTiles = (page: Page) =>
  page.getByRole('listitem').filter({
    has: page.getByRole('button', { name: /^More actions for/ }),
  });

async function expectNoCrash(page: Page, errors: ReadonlyArray<string>) {
  await expect(page.getByText('Something broke')).toHaveCount(0);
  await expect(page.getByText(/didn.t load/)).toHaveCount(0);
  expect(errors).toEqual([]);
}

test.describe('the ⋯ Remote on the profile', () => {
  test.beforeEach(async ({ page }) => {
    await signInAs(page.context(), 'alex');
  });

  // A lane and the Favourites slices: the two ways a block mounts its ⋯
  test('opens from a lane and from the Favourites slices', async ({ page }) => {
    const errors = watchForCrashes(page);
    for (const name of ['Up next', 'Favourites']) {
      await page.goto('/u/alex');
      const block = page.getByRole('region', { name });
      await block.scrollIntoViewIfNeeded();
      // Favourites show the ⋯ on the open slice only
      const more = block
        .getByRole('button', { name: /^More actions for/ })
        .filter({ visible: true })
        .first();
      await more.click();
      await expect(
        page.getByRole('menu', { name: /^Actions for/ }),
      ).toBeVisible();
      await expectNoCrash(page, errors);
      await page.keyboard.press('Escape');
      await expect(
        page.getByRole('menu', { name: /^Actions for/ }),
      ).toHaveCount(0);
    }
  });

  test('opens from a Watching tile (N E S Q), and Q (Stopped watching) takes the tile out', async ({
    page,
  }) => {
    const errors = watchForCrashes(page);
    await page.goto('/u/alex/library/watching');
    const tiles = libraryTiles(page);
    await expect(tiles.first()).toBeVisible();
    const before = await tiles.count();
    const first = tiles.first();
    await first.hover();
    await first.getByRole('button', { name: /^More actions for/ }).click();
    await expect(
      page.getByRole('menu', { name: /^Actions for/ }),
    ).toBeVisible();
    await expect(
      page
        .getByRole('menu', { name: /^Actions for/ })
        .locator('[aria-keyshortcuts]')
        .evaluateAll((keys) =>
          keys.map((key) => key.getAttribute('aria-keyshortcuts')),
        ),
    ).resolves.toEqual(['N', 'E', 'S', 'Q']);
    await expectNoCrash(page, errors);

    await page.getByRole('menuitem', { name: 'Stopped watching' }).click();
    await expect(tiles).toHaveCount(before - 1);
    await expect(page.getByText(/^Stopped .+ at S\d{2}E\d{2}$/)).toBeVisible();
    await expectNoCrash(page, errors);
  });

  test('W on a Watchlist tile removes it when the Remote closes', async ({
    page,
  }) => {
    const errors = watchForCrashes(page);
    await page.goto('/u/alex/library/watchlist');
    const tiles = libraryTiles(page);
    await expect(tiles.first()).toBeVisible();
    const title = (
      await tiles
        .first()
        .getByRole('button', { name: /^More actions for/ })
        .getAttribute('aria-label')
    )?.replace(/^More actions for /, '');
    await tiles.first().hover();
    await tiles
      .first()
      .getByRole('button', { name: /^More actions for/ })
      .click();
    const menu = page.getByRole('menu', { name: /^Actions for/ });
    await menu.getByRole('menuitemcheckbox', { name: /watchlist/ }).click();
    // still there under the pointer while the Remote is open
    await expect(tiles.filter({ hasText: title ?? '' })).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(tiles.filter({ hasText: title ?? '' })).toHaveCount(0);
    await expectNoCrash(page, errors);
  });

  test('N on a Watching tile marks the episode after the tile’s', async ({
    page,
  }) => {
    const errors = watchForCrashes(page);
    await page.goto('/u/alex/library/watching');
    const tile = libraryTiles(page).filter({
      hasText: 'Dexter: Resurrection',
    });
    // the code badge is the next episode
    await expect(tile.getByText('S01E08', { exact: true })).toBeVisible();
    await tile.hover();
    await tile.getByRole('button', { name: /^More actions for/ }).click();
    await page.getByRole('menuitem', { name: /Watched next episode/ }).click();
    await expect(page.getByText(/^Marked S01E08\b.*· Just now/)).toBeVisible({
      timeout: 15_000,
    });
    // the tile itself (the open Remote names the next episode too)
    await expect(
      tile.getByRole('link').getByText('S01E09', { exact: true }),
    ).toBeVisible();
    await expectNoCrash(page, errors);
  });

  // A row's answer once wrote the pref alone, with no Undo, and the next
  // row's button slid under the pointer: a double-click answered two series
  test('Snooze and Stop watching answer a Paused row; a double-click stops one, with Undo', async ({
    page,
  }) => {
    const errors = watchForCrashes(page);
    await page.goto('/u/alex');
    const paused = page.getByRole('region', { name: 'Paused' });
    await paused.scrollIntoViewIfNeeded();
    const snoozes = paused.getByRole('button', { name: /^Snooze / });
    const stops = paused.getByRole('button', { name: /^Stop watching / });
    await expect(snoozes.first()).toBeVisible();
    await expect(
      paused.getByText('Back in 3 months', { exact: true }).first(),
    ).toBeVisible();
    const before = await snoozes.count();
    expect(before).toBeGreaterThan(2);
    await snoozes.first().click();
    // the snoozed row leaves
    await expect(snoozes).toHaveCount(before - 1);
    // the next row's Stop watching slides into the spot: the second click is no press
    await stops.first().dblclick();
    await expect(stops).toHaveCount(before - 2);
    // the toast says where it stopped
    await expect(page.getByText(/^Stopped .+ at S\d{2}E\d{2}$/)).toBeVisible();
    const undo = page.getByRole('button', { name: 'Undo' });
    await undo.click();
    await expect(stops).toHaveCount(before - 1);
    await expectNoCrash(page, errors);
  });

  test('a snooze says when the series is back, and its Undo brings the row back', async ({
    page,
  }) => {
    const errors = watchForCrashes(page);
    await page.goto('/u/alex');
    const paused = page.getByRole('region', { name: 'Paused' });
    await paused.scrollIntoViewIfNeeded();
    const snoozes = paused.getByRole('button', { name: /^Snooze / });
    await expect(snoozes.first()).toBeVisible();
    const before = await snoozes.count();
    await snoozes.first().click();
    await expect(snoozes).toHaveCount(before - 1);
    await expect(
      page.getByText(/^Snoozed .+ · back [A-Z][a-z]{2} \d{1,2}$/),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(snoozes).toHaveCount(before);
    await expectNoCrash(page, errors);
  });

  test('Stop all sweeps the lane out, and one Undo brings every row back', async ({
    page,
  }) => {
    const errors = watchForCrashes(page);
    await page.goto('/u/alex');
    const paused = page.getByRole('region', { name: 'Paused' });
    await paused.scrollIntoViewIfNeeded();
    const snoozes = paused.getByRole('button', { name: /^Snooze / });
    await expect(snoozes.first()).toBeVisible();
    const before = await snoozes.count();
    await paused.getByRole('button', { name: 'Stop all' }).click();
    await expect(paused.getByText('Nothing paused')).toBeVisible();
    await expect(page.getByText(/^Stopped \d+ series$/)).toBeVisible();
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(snoozes).toHaveCount(before);
    await expectNoCrash(page, errors);
  });
});
