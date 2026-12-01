import { expect, test } from '@playwright/test';
import { expectParity, parityTable } from './helpers/parity';
import { namedViewports, VIEWPORTS as SIZES } from './helpers/placeholders';
import { setCircleHint, setLibraryHint, signInAs } from './helpers/session';
import { measureParity } from './helpers/shellParity';
import { fontsSettled } from './helpers/viewport';

// Shell mechanism: `instant()` (`helpers/shellParity.ts`); the shell and the viewer's holes are held by `instant()` on the production build.

/**
 * Placeholder parity for the show page (`helpers/shellParity.ts`): every
 * placeholder is the box of what replaces it, and nothing shifts.
 *
 * - The page shell (a show nobody has visited: `/900004`, the stub's median
 *   show: a three-line description, twelve keywords, three seasons): the whole
 *   page, section by section.
 * - The viewer's holes on a prerendered show (The Bear): the progress line,
 *   the first-tracking prompt, the actions and the episodes wall.
 * - Your circle (its hint reserves the box): its row in the Seen-before card,
 *   or its line where no card shows.
 * - The season facts' ghost while a season switch loads (ea19a2b1d).
 *
 * The prompt ghost's flat look is `PromptCard.test.tsx`'s, the pre-paint
 * hint script's cost `viewerHintsScript.test.ts`'s, and which viewer's hint
 * counts `htmlHints.test.ts`'s.
 *
 * Known, deliberate differences, so they are not asserted: the age rating
 * and provider are the end of a row (its width follows the region); a
 * viewer's own season can be a different height than the signed-out
 * default's. The first-tracking prompt is shell content for everyone,
 * hidden before the first paint where this browser knows it isn't for the
 * viewer, and for the page view where it knows nothing of a signed-in
 * viewer's library yet.
 *
 * Not one layout shift, the header's included (`zeroShift`, `countHeader`).
 */

const VIEWPORTS = namedViewports('desktop', 'phone');

const SHELL = [
  'show',
  'progress',
  'imdb',
  'actions',
  'cast-block',
  'episodes-section',
  'recommendations',
  'lower-band',
  'storyline-grid',
  'keywords',
  'information',
  'first-tracking',
] as const;

/** The Bear's own prerendered shell (not the route's generic one) */
const BEAR_SHELL_TEXT = 'A made-up kitchen drama about a family sandwich shop.';

for (const viewport of VIEWPORTS) {
  test(`page shell, signed out (${viewport.name})`, async ({
    baseURL,
    page,
  }) => {
    await page.setViewportSize(viewport);
    const parity = await measureParity(page, {
      baseURL,
      countHeader: true,
      goto: () => page.goto('/900004/harbour-lights'),
      ready: () =>
        expect(page.locator('[data-placeholder="show"]')).toBeVisible(),
      shot: `show-shell-${viewport.name}`,
    });
    console.log(parityTable(parity, `${viewport.name} shell`));
    expectParity(parity, { names: SHELL, zeroShift: true });
  });
}

/**
 * The viewer's holes on a prerendered show, in the two states the pre-paint
 * library hint picks (one width each): a show the viewer hasn't tracked
 * keeps the prompt's space, a tracked one reserves none.
 */
test('a show the viewer has not tracked: the prompt has its space (phone)', async ({
  baseURL,
  context,
  page,
}) => {
  await page.setViewportSize(SIZES.phone);
  await signInAs(context, 'nina');
  await setLibraryHint(context, 'nina', [7]);
  const parity = await measureParity(page, {
    baseURL,
    countHeader: true,
    goto: () => page.goto('/136315/the-bear'),
    ready: () =>
      expect(
        page.locator('[data-placeholder="progress"]').first(),
      ).toBeAttached(),
    shellText: BEAR_SHELL_TEXT,
    shot: 'show-bear-nina-phone',
  });
  console.log(parityTable(parity, 'phone bear nina'));
  // the prompt is shell content: nothing streams in
  expect(parity.slots['first-tracking']?.height ?? 0).toBeGreaterThan(60);
  expectParity(parity, {
    names: ['progress', 'actions', 'episodes'],
    zeroShift: true,
  });
});

test('a tracked show: nothing is reserved and nothing closes (desktop)', async ({
  baseURL,
  context,
  page,
}) => {
  await page.setViewportSize(SIZES.desktop);
  await signInAs(context, 'alex');
  await setLibraryHint(context, 'alex', [136315]);
  const parity = await measureParity(page, {
    baseURL,
    countHeader: true,
    goto: () => page.goto('/136315/the-bear'),
    ready: () =>
      expect(
        page.locator('[data-placeholder="progress"]').first(),
      ).toBeAttached(),
    shellText: BEAR_SHELL_TEXT,
  });
  console.log(parityTable(parity, 'desktop bear alex tracked'));
  expect(parity.placeholders['first-tracking']?.height ?? 0).toBe(0);
  expect(parity.slots['first-tracking']?.height ?? 0).toBe(0);
  expectParity(parity, { names: ['progress', 'actions'], zeroShift: true });
});

/**
 * A signed-in viewer's first page on a browser (no library hint yet): the
 * prompt can't know if the show is theirs, so it is hidden for the page
 * view (`data-show-prompt="unknown"`). Shown, it closed on a tracked show
 * (78px at 1440, 118px on a phone); opened by the marks, it would push the
 * page down on another. One viewer of each kind, one width each.
 */
for (const [viewer, size, kind] of [
  ['alex', 'phone', 'a tracked show: nothing closes'],
  ['nina', 'desktop', 'a show not tracked: nothing opens'],
] as const) {
  test(`no library hint on this browser yet, ${kind} (${size})`, async ({
    baseURL,
    context,
    page,
  }) => {
    await page.setViewportSize(SIZES[size]);
    await signInAs(context, viewer);
    const parity = await measureParity(page, {
      baseURL,
      countHeader: true,
      goto: () => page.goto('/136315/the-bear'),
      ready: () =>
        expect(
          page.locator('[data-placeholder="progress"]').first(),
        ).toBeAttached(),
      shellText: BEAR_SHELL_TEXT,
    });
    console.log(parityTable(parity, `${size} bear ${viewer} no hint`));
    expect(parity.placeholders['first-tracking']?.height ?? 0).toBe(0);
    expect(parity.slots['first-tracking']?.height ?? 0).toBe(0);
    expectParity(parity, { names: ['progress', 'actions'], zeroShift: true });
  });
}

/**
 * Your circle, reserved before the first paint by its hint (the stub's
 * circle: `fixtures/show-circle.ts`): in the Seen-before card on a show the
 * viewer hasn't started (Harbour Lights), as a line of its own on one they
 * track (The Bear). Its ghost is the row's box, and nothing moves.
 */
test('Your circle in the Seen-before card: its row has its space (desktop)', async ({
  baseURL,
  context,
  page,
}) => {
  await page.setViewportSize(SIZES.desktop);
  await signInAs(context, 'alex');
  await setLibraryHint(context, 'alex', [136315]);
  await setCircleHint(context, 'alex', [136315, 900004]);
  const parity = await measureParity(page, {
    baseURL,
    countHeader: true,
    goto: () => page.goto('/900004/harbour-lights'),
    ready: () =>
      expect(
        page.locator('[data-placeholder="circle-card"]').first(),
      ).toBeVisible(),
  });
  console.log(parityTable(parity, 'desktop harbour alex circle card'));
  // the hairline and the row (its 12px above sit outside the box)
  expect(parity.slots['circle-card']?.height ?? 0).toBe(37);
  expectParity(parity, {
    names: ['progress', 'actions', 'circle-card'],
    zeroShift: true,
  });
});

test('Your circle’s line where no card shows: it has its space (phone)', async ({
  baseURL,
  context,
  page,
}) => {
  await page.setViewportSize(SIZES.phone);
  await signInAs(context, 'alex');
  await setLibraryHint(context, 'alex', [136315]);
  await setCircleHint(context, 'alex', [136315]);
  const parity = await measureParity(page, {
    baseURL,
    countHeader: true,
    goto: () => page.goto('/136315/the-bear'),
    ready: () =>
      expect(
        page.locator('[data-placeholder="circle-line"]').first(),
      ).toBeVisible(),
    shellText: BEAR_SHELL_TEXT,
  });
  console.log(parityTable(parity, 'phone bear alex circle line'));
  expect(parity.slots['circle-line']?.height ?? 0).toBe(44);
  expectParity(parity, {
    names: ['progress', 'actions', 'circle-line'],
    zeroShift: true,
  });
});

/**
 * The season's facts while its episodes load (a season switch) are ghosts of
 * the words they will be (`seasonFactsEstimate`), in the facts' own row: on a
 * small phone Season 2's facts (done through a skip: "Jun 22, 2023 ·
 * 10 episodes · Watched" / "1 skipped") take two lines, and so does their
 * placeholder: the header keeps
 * its height when they land.
 */
for (const width of [360]) {
  test(`the season facts' placeholder takes the facts' lines (${width}px)`, async ({
    context,
    page,
  }) => {
    await page.setViewportSize({ height: 780, width });
    await signInAs(context, 'alex');
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route('**/api/series/136315/season/2', async (route) => {
      await held;
      await route.continue();
    });
    await page.goto('/136315/the-bear?season=3');
    // the visible header (the shell's signed-out copy stays hidden)
    const header = page
      .locator('[data-season-header]')
      .filter({ visible: true })
      .first();
    await expect(header).toContainText('4 of 10 watched');
    await expect(async () => {
      await header.getByRole('combobox', { name: 'Season' }).click();
      await expect(page.getByRole('option', { name: /^Season 2/ })).toBeVisible(
        { timeout: 1000 },
      );
    }).toPass();
    await page.getByRole('option', { name: /^Season 2/ }).click();
    const ghost = header.locator('[data-placeholder="season-facts"]');
    await expect(ghost).toBeVisible();
    await fontsSettled(page);
    const before = (await header.boundingBox())?.height ?? 0;
    release();
    await expect(ghost).toHaveCount(0);
    await expect(header).toContainText('10 episodes, Watched, 1 skipped');
    const after = (await header.boundingBox())?.height ?? -1;
    expect(Math.abs(after - before)).toBeLessThanOrEqual(1);
  });
}
