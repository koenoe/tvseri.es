import { findOverflow, formatProblems } from './helpers/overflow';
import { expect, test } from './helpers/test';
import { pageSettled, phoneScrollbars } from './helpers/viewport';

/**
 * Stats on a narrow phone (375): no sideways scroll, no value cut, no drawing
 * outside its column. The stub has a year in progress, so the pill row holds
 * its widest pill ("so far").
 */
const LAST_YEAR = new Date().getUTCFullYear() - 1;

// 375: Biggest night's card cut "5h 48m" mid-glyph, the year pills cut
// "More" to "Mor", and the Every day months (103px each) ran into each other
// and past the card
test('stats at 375 cuts nothing and keeps each month in its column', async ({
  page,
}) => {
  await page.setViewportSize({ height: 667, width: 375 });
  await phoneScrollbars(page, 375);
  await page.goto(`/u/lena/stats/${LAST_YEAR}`);
  await expect(
    page.getByRole('img', { exact: true, name: `Jan ${LAST_YEAR}` }),
  ).toBeVisible();
  await pageSettled(page);

  // text that doesn't fit; not `covered`: Popular unwatched's watchlist
  // button sits on its poster's link by design
  const problems = (await findOverflow(page)).filter(
    (problem) => problem.kind !== 'covered',
  );
  expect(problems, formatProblems(problems)).toEqual([]);

  const monthsOutside = await page
    .locator(`svg[role="img"][aria-label$=" ${LAST_YEAR}"]`)
    .evaluateAll((drawings) =>
      drawings
        .filter((drawing) => drawing.getBoundingClientRect().width > 0)
        .filter((drawing) => {
          const box = drawing.getBoundingClientRect();
          const column = drawing.parentElement?.getBoundingClientRect();
          return !column || box.right > column.right + 0.5;
        })
        .map((drawing) => drawing.getAttribute('aria-label')),
    );
  expect(monthsOutside).toEqual([]);
});
