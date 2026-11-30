import { expect, type Page, test } from '@playwright/test';

import { expectHydrated } from './helpers';
import { markWatched, signInAs } from './helpers/session';
import { fontsSettled, phoneScrollbars } from './helpers/viewport';

/**
 * The episode wall in the browser: Show all and Show fewer, and controls
 * that never slide under the pointer (a second click lands on what moved
 * into its spot, or comes while the first press's write is out). The shows
 * are The Bear and the stub's one-season wall lab (`fixtures/show/catalog.ts`).
 * The wall's composition and tile layout are unit-tested (`episodes/wall.ts`,
 * `episodes/tileLayout.ts`).
 */

async function openWall(
  page: Page,
  id: number,
  watched: ReadonlyArray<number>,
) {
  await page.goto(`/${id}/x`);
  const wall = page
    .getByTestId('route-show')
    .locator('[role="group"][aria-label*="what you haven"]');
  await expect(wall).toBeVisible();
  if (watched.length) {
    await expect(wall.locator('[data-wall-group="watched"]')).toBeVisible();
  }
  await fontsSettled(page);
}

const WIDTH = 390;
const SHOW_ALL = 'Show all 13 episodes';

test(`Show all shows the whole season at once, no pager (${WIDTH}px)`, async ({
  context,
  page,
}) => {
  await page.setViewportSize({ height: 1000, width: WIDTH });
  await phoneScrollbars(page, WIDTH);
  await signInAs(context, 'nina');
  await markWatched('nina', 920_013, 1, [13]);
  await openWall(page, 920_013, [13]);
  const wall = page
    .getByTestId('route-show')
    .locator('[role="group"][aria-label*="what you haven"]');
  const visibleTiles = wall.locator('[data-episode-tile]:visible');
  const showAll = wall.getByRole('button', { name: SHOW_ALL });
  await expect(showAll).toHaveAttribute('aria-expanded', 'false');
  // the wall streams and hydrates after the page: a press before that is lost
  await expectHydrated(showAll);
  await showAll.click();
  // E1 Focus + E2–E12 open + E13 in the watched group: all 13.
  await expect(visibleTiles).toHaveCount(13);
  await expect(
    wall.getByRole('button', { name: /^Show (all|\d+ more)/ }),
  ).toHaveCount(0);
  await expect(
    wall.getByRole('button', { name: /Next episodes|Previous episodes/ }),
  ).toHaveCount(0);
  // Scrolled to the end, nothing else appears; Show fewer folds back.
  await wall.locator('[data-episode-tile="S01E12"]').scrollIntoViewIfNeeded();
  await expect(visibleTiles).toHaveCount(13);
  // One button in both states
  const fewer = wall.getByRole('button', { name: 'Show fewer' });
  await expect(fewer).toHaveAttribute('aria-expanded', 'true');
  await fewer.click();
  await expect(visibleTiles).toHaveCount(3);
  await expect(wall.getByRole('button', { name: SHOW_ALL })).toBeFocused();
});

/**
 * Holds every server action (the marks stay optimistic, nothing settles)
 * until `release()`: what a press does while its write is still out.
 */
async function holdActions(page: Page) {
  const held: Array<() => Promise<void>> = [];
  let holding = true;
  await page.route('**/*', (route) => {
    const request = route.request();
    if (request.method() !== 'POST' || !request.headers()['next-action']) {
      return route.fallback();
    }
    if (!holding) {
      return route.continue();
    }
    held.push(() => route.continue());
  });
  return async () => {
    holding = false;
    await Promise.all(held.splice(0).map((go) => go()));
  };
}

const centre = async (page: Page, selector: string) => {
  await page.locator(selector).scrollIntoViewIfNeeded();
  const box = await page.locator(selector).boundingBox();
  if (!box) {
    throw new Error(`no box for ${selector}`);
  }
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

test.describe('controls never slide under the pointer', () => {
  test('a double-click on Show opens the stack and unmarks nothing', async ({
    context,
    page,
  }) => {
    await signInAs(context, 'alex');
    // alex has watched all of Season 1: one stack of eight
    await page.goto('/136315/the-bear?season=1');
    const show = page.getByRole('button', { exact: true, name: 'Show' });
    await show.dblclick();
    await expect(page.locator('[data-episode-tile="S01E02"]')).toBeVisible();
    await expect(page.getByText(/unmarked|Unmarked/)).toHaveCount(0);
    await expect(
      page.locator('[data-episode-tile="S01E02"] button[aria-pressed="true"]'),
    ).toHaveCount(1);
  });

  test('a double-click where an unmarked eye was unmarks only that one', async ({
    context,
    page,
  }) => {
    await signInAs(context, 'alex');
    await page.goto('/136315/the-bear?season=1');
    await page.getByRole('button', { exact: true, name: 'Show' }).click();
    const { x, y } = await centre(
      page,
      '[data-episode-tile="S01E04"] button[aria-pressed="true"]',
    );
    // unmark E04; the second click lands on what moved in there
    await page.mouse.dblclick(x, y);
    await expect(page.getByText(/S01E04 .*unmarked/)).toBeVisible();
    // only E04: seven of eight still watched (the rest re-fold into stacks)
    await expect(
      page.getByRole('group', { name: /^Season 1: 7 of 8 watched/ }),
    ).toBeVisible();
  });

  test('a tap where an eye was, while its write is out, presses nothing else', async ({
    context,
    page,
  }) => {
    await signInAs(context, 'alex');
    await page.goto('/136315/the-bear?season=1');
    await page.getByRole('button', { exact: true, name: 'Show' }).click();
    const release = await holdActions(page);
    const { x, y } = await centre(
      page,
      '[data-episode-tile="S01E04"] button[aria-pressed="true"]',
    );
    // two single clicks (a double-tap reports no click count)
    await page.mouse.click(x, y);
    await page.mouse.click(x, y);
    await release();
    await expect(page.getByText(/S01E04 .*unmarked/)).toBeVisible();
    await expect(
      page.getByRole('group', { name: /^Season 1: 7 of 8 watched/ }),
    ).toBeVisible();
  });

  for (const how of ['double-click', 'tap while out'] as const) {
    test(`Next up: a ${how} marks one episode, not the next one too`, async ({
      context,
      page,
    }) => {
      await page.setViewportSize({ height: 1000, width: 1440 });
      await signInAs(context, 'nina');
      await markWatched('nina', 920_004, 1, [3, 4]);
      await openWall(page, 920_004, [3, 4]);
      await expect(page.locator('header .animate-pulse')).toHaveCount(0);
      const release = how === 'tap while out' ? await holdActions(page) : null;
      const pill = page
        .getByRole('button', { name: /^Mark S01E01 watched/ })
        .first();
      await pill.scrollIntoViewIfNeeded();
      const box = await pill.boundingBox();
      if (!box) {
        throw new Error('no Next up pill');
      }
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      if (release) {
        await page.mouse.click(x, y);
        // the pill now reads "Mark S01E02 watched" in the same spot
        await expect(
          page.getByRole('button', { name: /^Mark S01E02 watched/ }),
        ).toBeVisible();
        await page.mouse.click(x, y);
        await release();
      } else {
        await page.mouse.dblclick(x, y);
      }
      await expect(page.getByText(/^Marked S01E01(?!–)/)).toBeVisible();
      await expect(page.locator('[data-focus-layout]')).toHaveAttribute(
        'data-episode-tile',
        'S01E02',
      );
      // what the server saved: E1 only
      await page.waitForLoadState('networkidle');
      await openWall(page, 920_004, [1, 3, 4]);
      await expect(page.locator('[data-focus-layout]')).toHaveAttribute(
        'data-episode-tile',
        'S01E02',
      );
      await expect(page.locator('[data-wall-group="watched"] h3')).toHaveText(
        /3 watched/i,
      );
    });
  }
});
