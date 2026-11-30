import { expect, type Page, test } from '@playwright/test';

import { findOverflow, formatProblems } from './helpers/overflow';
import { failSharedRead } from './helpers/session';
import { pageSettled, phoneScrollbars } from './helpers/viewport';

/**
 * Discover holds its text (`helpers/overflow.ts`): no sideways scroll, no
 * text outside its card, no value cut without an ellipsis. Checked where it
 * broke: the hub was 850px wide in an 800px window, and the Drama landing's
 * "Where to start" facts sat outside their cards (fixed in 9aff760bd).
 *
 * The landings whose hero draws chips are also checked failed (their reads
 * answer 503): a check found the hero's chip ghosts 824px wide, the page
 * scrolling sideways at 800 and 390 (QA-2 B5, fixed in 3659cd6ec). The
 * failed hero is the loading placeholder's own layout
 * (`LandingHeroDetailsSkeleton`, only the fill differs);
 * `placeholders-landings` holds the loading shells to their content's size.
 * Decade and language heroes draw no chips.
 */

const WIDTHS = [390, 800, 1440] as const;

const PAGES: Readonly<Record<(typeof WIDTHS)[number], ReadonlyArray<string>>> =
  {
    390: ['/genre/drama'],
    800: ['/discover'],
    1440: ['/genre/drama'],
  };

/** A slug with hero chips that no other spec opens: its reads fail in this run */
const FAILED: Readonly<Record<(typeof WIDTHS)[number], ReadonlyArray<string>>> =
  {
    390: ['/genre/western'],
    800: ['/network/bbc-one'],
    1440: [],
  };

/** Every section has streamed in and the images are settled */
async function arrived(page: Page) {
  await pageSettled(page);
}

for (const width of WIDTHS) {
  test.describe(`Discover overflow at ${width}px`, () => {
    test.use({ viewport: { height: width < 500 ? 844 : 900, width } });
    test.beforeEach(async ({ page }) => {
      await phoneScrollbars(page, width);
    });

    for (const path of PAGES[width]) {
      test(path, async ({ page }) => {
        await page.goto(path);
        await arrived(page);
        const problems = await findOverflow(page);
        expect(problems, formatProblems(problems)).toEqual([]);
      });
    }

    for (const path of FAILED[width]) {
      test(`${path} failed`, async ({ page }) => {
        await failSharedRead(`/discover/landing${path}`);
        await page.goto(path);
        await expect(page.getByText(/didn.t load/i).first()).toBeVisible();
        await arrived(page);
        const problems = await findOverflow(page);
        expect(problems, formatProblems(problems)).toEqual([]);
      });
    }
  });
}
