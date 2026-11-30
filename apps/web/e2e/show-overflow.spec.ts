import { expect, test } from '@playwright/test';

import { findOverflow, formatProblems } from './helpers/overflow';
import { signInAs } from './helpers/session';
import {
  clientSize,
  pageLine,
  pageSettled,
  phoneScrollbars,
} from './helpers/viewport';

/**
 * The series page holds its text on a phone (`helpers/overflow.ts`): no
 * sideways scroll, no text outside its card, no value cut without an
 * ellipsis. Signed in (alex): The Bear's S2, with watched stacks and a
 * skipped episode, on the smallest phone. (Phones only: the desktop page's
 * overlapping cast faces read as one control over another to the scan, by
 * design.)
 */

const WIDTH = 360;

test.use({ viewport: { height: 844, width: WIDTH } });

test.beforeEach(async ({ context, page }) => {
  await phoneScrollbars(page, WIDTH);
  await signInAs(context, 'alex');
});

test(`The Bear season 2 holds its text at ${WIDTH}px`, async ({ page }) => {
  await page.goto('/136315/the-bear?season=2');
  await expect(
    page.locator('section[aria-label="Episodes"] [data-episode-tile]').first(),
  ).toBeVisible();
  await pageSettled(page);
  const problems = await findOverflow(page);
  expect(problems, formatProblems(problems)).toEqual([]);

  // Bug: beside the fanned stills and the Show / Skipped pill the stack and
  // skipped rows' text had ~50px ("E01–…" / "4" / "episodes" / "· Jul"),
  // wrapped rather than overflowing, so the scan above passed it
  const rows = page.locator(
    '[data-stack-episodes], [data-episode-tile]:has(button[aria-label^="Skipped"])',
  );
  // two runs of watched episodes and the skipped E05 between them
  await expect(rows).toHaveCount(3);
  // the text keeps at least a third of its row, whatever the fonts
  const shares = await rows.evaluateAll((elements) =>
    elements.map((row) => {
      const text = row.querySelector('b')?.parentElement;
      return (
        (text?.getBoundingClientRect().width ?? 0) /
        row.getBoundingClientRect().width
      );
    }),
  );
  for (const share of shares) {
    expect(share, 'text width / row width').toBeGreaterThanOrEqual(1 / 3);
  }
});

// Bug: at 360 the ⋯ sheet's keys ran past the gutter to 353px: the dialog's
// grid took the big key's nowrap label as its column's minimum. The sheet
// pads with the page gutter (`px-gutter`): its keys start on the page line
// and end as far from the right edge
test(`the ⋯ sheet keeps the page gutters at ${WIDTH}px`, async ({ page }) => {
  await page.goto('/136315/the-bear');
  await page
    .getByRole('button', { name: 'More actions for The Bear' })
    .filter({ visible: true })
    .first()
    .click();
  const keys = page.getByRole('menu').locator('button');
  await expect(keys.first()).toBeVisible();
  const edges = await keys.evaluateAll((buttons) => {
    const boxes = buttons.map((button) => button.getBoundingClientRect());
    return {
      left: Math.min(...boxes.map((box) => box.left)),
      right: Math.max(...boxes.map((box) => box.right)),
    };
  });
  const [room, line] = await Promise.all([clientSize(page), pageLine(page)]);
  expect(Math.abs(edges.left - line)).toBeLessThanOrEqual(0.5);
  expect(Math.abs(edges.right - (room.width - line))).toBeLessThanOrEqual(0.5);
});
