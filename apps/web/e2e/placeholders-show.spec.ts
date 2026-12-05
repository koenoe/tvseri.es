import { expectParity, parityTable } from './helpers/parity';
import { namedViewports, VIEWPORTS as SIZES } from './helpers/placeholders';
import { setCircleHint, setLibraryHint, signInAs } from './helpers/session';
import { measureParity } from './helpers/shellParity';
import { expect, test } from './helpers/test';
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
 * - Your circle (its hint reserves the box, `fixtures/show-circle.ts`), in
 *   the viewer-hole checks below: its row in the Seen-before card, its line
 *   where no card shows, the prompt's state unknown included.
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

// The shell once, at 1440 (one check per page type); the viewer's holes
// below run on a phone
const VIEWPORTS = namedViewports('desktop');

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
/**
 * A show not tracked: the card is shell content, and Your circle's row in
 * it is reserved by its hint. alex's circle has Harbour Lights; nina's hint
 * says The Bear but her circle can't be read (no snapshot yet): the row's
 * box stays blank, hairline and all, for the load.
 *
 * The Bear waits for its own shell (`shellText`): React streams that shell's
 * content after the route's generic one and reveals it at least 300ms after
 * the first paint, so without the wait a slow runner measured the generic
 * show's boxes (CI run 47069625195). Harbour Lights is the median show the
 * generic shell is drawn for, so either shell has its boxes.
 */
for (const [viewer, path, library, circle, read, shellText] of [
  ['alex', '/900004/harbour-lights', [136315], [900004], true, undefined],
  ['nina', '/136315/the-bear', [7], [136315], false, BEAR_SHELL_TEXT],
] as const) {
  test(`a show the viewer has not tracked: the prompt has its space, Your circle its row in it (${viewer}, phone)`, async ({
    baseURL,
    context,
    page,
  }) => {
    await page.setViewportSize(SIZES.phone);
    await signInAs(context, viewer);
    await setLibraryHint(context, viewer, library);
    await setCircleHint(context, viewer, circle);
    const parity = await measureParity(page, {
      baseURL,
      countHeader: true,
      goto: () => page.goto(path),
      ready: () =>
        expect(
          page.locator('[data-placeholder="progress"]').first(),
        ).toBeAttached(),
      shellText,
      shot: `show-${viewer}-card-phone`,
    });
    console.log(parityTable(parity, `phone ${viewer} card`));
    // the prompt is shell content: nothing streams in but its circle row
    expect(parity.slots['first-tracking']?.height ?? 0).toBeGreaterThan(60);
    const names = ['progress', 'actions', 'episodes'];
    expectParity(parity, {
      names: read ? [...names, 'circle-card'] : names,
      zeroShift: true,
    });
  });
}

test('a tracked show: nothing closes, and Your circle has its line (desktop)', async ({
  baseURL,
  context,
  page,
}) => {
  await page.setViewportSize(SIZES.desktop);
  await signInAs(context, 'alex');
  await setLibraryHint(context, 'alex', [136315]);
  await setCircleHint(context, 'alex', [136315]);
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
  expectParity(parity, {
    names: ['progress', 'actions', 'circle-line'],
    zeroShift: true,
  });
});

/**
 * A signed-in viewer's first page on a browser (no library hint yet): the
 * prompt can't know if the show is theirs, so it is hidden for the page
 * view (`data-show-prompt="unknown"`). Shown, it closed on a tracked show
 * (78px at 1440, 118px on a phone); opened by the marks, it would push the
 * page down on another. One viewer of each kind, one width each.
 */
for (const [viewer, size, kind] of [
  ['alex', 'phone', 'a tracked show: nothing closes, Your circle has its line'],
  ['nina', 'desktop', 'a show not tracked: nothing opens, a blank line stays'],
] as const) {
  test(`no library hint on this browser yet, ${kind} (${size})`, async ({
    baseURL,
    context,
    page,
  }) => {
    await page.setViewportSize(SIZES[size]);
    await signInAs(context, viewer);
    // with no card, Your circle's line: alex's circle has The Bear;
    // nina's can't be read (no snapshot yet), so her reserved line stays
    // blank for the load
    await setCircleHint(context, viewer, [136315]);
    const circle = viewer === 'alex';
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
    const names = ['progress', 'actions'];
    expectParity(parity, {
      names: circle ? [...names, 'circle-line'] : names,
      zeroShift: true,
    });
  });
}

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
    // a retry never presses the combobox while its sheet is open: the sheet
    // is modal, so that press could only wait out the test (a loaded
    // machine draws the options after the first try's second)
    const picker = header.getByRole('combobox', { name: 'Season' });
    await expect(async () => {
      if ((await picker.getAttribute('aria-expanded')) !== 'true') {
        await picker.click();
      }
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
