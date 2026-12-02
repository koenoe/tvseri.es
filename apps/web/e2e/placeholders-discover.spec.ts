import { expect, type Page, test } from '@playwright/test';

import { CLS_LIMIT, readShifts, SHIFT_OBSERVER } from './helpers/parity';
import { VIEWPORTS } from './helpers/placeholders';
import { signInAs } from './helpers/session';
import { layoutSettled, untilStable } from './helpers/viewport';

/**
 * What changes on Discover after the first paint: the hub and an index
 * page load without a layout shift, and a signed-in viewer's marks on a
 * landing (the Watched labels and the "You’ve seen N of M" lines), which
 * arrive on the client after hydration, fade in instead of popping and move
 * nothing (dbfacb42f: the ranked list's labels and the seen lines popped).
 * `placeholders-landings` holds the landings' loading shells to their
 * content's size.
 */

/** Every streamed part is in, the images and fonts have settled */
async function settle(page: Page) {
  await expect(page.locator('[data-placeholder]:visible')).toHaveCount(0, {
    timeout: 30_000,
  });
  // the fonts in, the images done and the size still (no `networkidle`:
  // the page prefetches its links long after it stopped changing)
  await layoutSettled(page);
  // a late shift: the page has stopped growing (the footer is the last thing
  // that can move)
  await untilStable(
    () => page.evaluate(() => document.documentElement.scrollHeight),
    { message: 'the page kept growing', quietMs: 400 },
  );
}

/** The hub at both widths, one index page (they share a layout) on a desktop */
const STATIC_PAGES = {
  desktop: ['/discover', '/network'],
  phone: ['/discover'],
} as const;

for (const name of ['desktop', 'phone'] as const) {
  test.describe(`Discover loads without a shift (${name})`, () => {
    test.use({ viewport: VIEWPORTS[name] });

    for (const path of STATIC_PAGES[name]) {
      test(path, async ({ page }) => {
        await page.addInitScript(SHIFT_OBSERVER);
        await page.goto(path);
        await settle(page);
        const { cls, shifts } = await readShifts(page);
        expect(cls, shifts.join('\n')).toBeLessThan(CLS_LIMIT);
      });
    }
  });
}

/** The show ids a page links to (`/{id}/{slug}`), from its HTML */
async function linkedShowIds(page: Page, path: string): Promise<number[]> {
  const html = await (await page.request.get(path)).text();
  const ids = [...html.matchAll(/href=\\?"\/(\d+)[/"\\]/g)].map((match) =>
    Number(match[1]),
  );
  return [...new Set(ids)];
}

/**
 * Runs in the page: the marks drawn after hydration (the Watched label, the
 * "You’ve seen" line) that appear without fading in, named by where they
 * are. A mark fades when it or its parent transitions `opacity`.
 */
const poppingMarks = () => {
  const fades = (element: Element | null) => {
    if (!element) {
      return false;
    }
    const style = getComputedStyle(element);
    return (
      /\b(opacity|all)\b/.test(style.transitionProperty) &&
      style.transitionDuration.split(',').some((part) => parseFloat(part) > 0)
    );
  };
  const where = (element: Element) =>
    element.closest('[data-slot]')?.getAttribute('data-slot') ??
    element.closest('[aria-label]')?.getAttribute('aria-label') ??
    'page';
  const labels = [...document.querySelectorAll('span')].filter(
    (span) =>
      span.textContent === 'Watched' &&
      span.querySelector('svg') &&
      span.classList.contains('rounded-full'),
  );
  // the line's text itself, not the spans around it
  const notes = [...document.querySelectorAll('span')].filter(
    (span) =>
      span.children.length === 0 &&
      /^You’ve seen \d+ of \d+$/.test(span.textContent ?? ''),
  );
  return {
    labels: labels.length,
    notes: notes.length,
    popping: [...labels, ...notes]
      .filter((mark) => !fades(mark) && !fades(mark.parentElement))
      .map((mark) => `${mark.textContent} in ${where(mark)}`),
  };
};

// poster rows, Where to start, the ranked list
const SIGNED_IN_PAGE = '/genre/drama';

test('a signed-in viewer’s marks on a landing arrive without a shift or a pop', async ({
  context,
  page,
}) => {
  await page.setViewportSize(VIEWPORTS.desktop);
  await signInAs(context, 'alex');
  // every show the page links to is watched: every tile kind draws its label
  const watched = await linkedShowIds(page, SIGNED_IN_PAGE);
  expect(watched.length, 'shows on the page').toBeGreaterThan(0);
  await page.route('**/api/me/library-ids', (route) =>
    route.fulfill({
      json: { favorites: [], inProgress: [], watched, watchlist: [] },
    }),
  );
  await page.addInitScript(SHIFT_OBSERVER);
  await page.goto(SIGNED_IN_PAGE);
  await settle(page);

  const marks = await page.evaluate(poppingMarks);
  expect(marks.labels, 'Watched labels drawn').toBeGreaterThan(0);
  expect(marks.notes, 'seen lines drawn').toBeGreaterThan(0);
  expect(marks.popping, 'marks that pop in').toEqual([]);

  const { cls, shifts } = await readShifts(page);
  expect(cls, shifts.join('\n')).toBeLessThan(CLS_LIMIT);
});
