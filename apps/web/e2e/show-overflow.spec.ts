import { expect, test } from '@playwright/test';

import { findOverflow, formatProblems } from './helpers/overflow';
import { signInAs } from './helpers/session';
import { pageSettled, phoneScrollbars } from './helpers/viewport';

/**
 * The series page holds its text on a phone (`helpers/overflow.ts`): no
 * sideways scroll, no text outside its card, no value cut without an
 * ellipsis. Signed in (alex): The Bear's S2, with watched stacks and a
 * skipped episode, on the smallest phone, where the stack and skipped rows'
 * text once had ~50px beside their stills and pill. (Phones only: the
 * desktop page's overlapping cast faces read as one control over another to
 * the scan, by design.)
 */

const WIDTH = 360;

test.use({ viewport: { height: 844, width: WIDTH } });

test(`The Bear season 2 holds its text at ${WIDTH}px`, async ({
  context,
  page,
}) => {
  await phoneScrollbars(page, WIDTH);
  await signInAs(context, 'alex');
  await page.goto('/136315/the-bear?season=2');
  await expect(
    page.locator('section[aria-label="Episodes"] [data-episode-tile]').first(),
  ).toBeVisible();
  await pageSettled(page);
  const problems = await findOverflow(page);
  expect(problems, formatProblems(problems)).toEqual([]);
});
