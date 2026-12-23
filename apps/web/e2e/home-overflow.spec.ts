import { HOME_TITLE } from '../src/lib/home/homeCopy';
import { LONGEST_TITLE, lengthenTitles } from './helpers/longTitles';
import { findOverflow, formatProblems } from './helpers/overflow';
import { setLibraryHint, signInAs } from './helpers/session';
import { expect, type Page, test } from './helpers/test';
import { clientSize, pageSettled, phoneScrollbars } from './helpers/viewport';

/**
 * Home holds its text on a small phone and at 1440 (`helpers/overflow.ts`):
 * no sideways scroll, no text outside its card, no value cut without an
 * ellipsis, no control under something else. Each phone check is a layout
 * bug Home had; 1440 is the page kind's one desktop width, and at 320 and
 * 800 the longest real name once ran out of a card.
 */

/** The page has arrived, down to its last block, and holds its text */
async function expectNoOverflow(page: Page) {
  const last = page.locator('[data-slot="whats-on"]').filter({ visible: true });
  await expect(last).toBeVisible();
  await pageSettled(page);
  const problems = await findOverflow(page);
  expect(problems, formatProblems(problems)).toEqual([]);
}

test.describe('home overflow at 360px', () => {
  test.use({ viewport: { height: 844, width: 360 } });
  test.beforeEach(async ({ page }) => {
    await phoneScrollbars(page, 360);
  });

  test('signed out', async ({ page }) => {
    await page.goto('/');
    await expectNoOverflow(page);
  });

  // the heavy viewer (`marathonwatcher-2026`): long titles, a 1,048-episode
  // season in the tile, a 26-episode season in the lane row (the
  // tile and the row once set the page 429px wide on a phone)
  test('heavy viewer signed in', async ({ context, page }) => {
    await signInAs(context, 'marathonwatcher-2026');
    await page.goto('/');
    await expect(page.locator('[data-slot="continue"]')).toBeVisible();
    await expectNoOverflow(page);
  });

  // The picker's fan is clipped by its card: its outer posters run under the
  // card's edges on purpose, as a hand of cards does, never past its top or foot
  test('the picker’s fan stays inside its card', async ({ context, page }) => {
    await signInAs(context, 'alex');
    await page.goto('/');
    const pick = page
      .locator('[data-slot="pick-one"]')
      .filter({ visible: true });
    await expect(pick).toBeVisible();
    await pageSettled(page);
    const outside = await pick.evaluate((section) => {
      const card = section.firstElementChild;
      const fan = card?.querySelector('.origin-top');
      if (!card || !fan?.children.length) {
        return ['no fan'];
      }
      const out: string[] = [];
      const clip = getComputedStyle(card).overflowX;
      if (clip !== 'hidden' && clip !== 'clip') {
        out.push(`the card does not clip its fan (${clip})`);
      }
      const edge = card.getBoundingClientRect();
      const column = section.getBoundingClientRect();
      if (edge.left < column.left - 0.5 || edge.right > column.right + 0.5) {
        out.push('the card leaves its column');
      }
      for (const poster of fan.children) {
        const box = poster.getBoundingClientRect();
        if (box.top < edge.top || box.bottom > edge.bottom) {
          out.push(
            `a poster at ${Math.round(box.top)}–${Math.round(box.bottom)}, the card at ${Math.round(edge.top)}–${Math.round(edge.bottom)}`,
          );
        }
      }
      return out;
    });
    expect(outside).toEqual([]);
  });

  // At 360 the 328px premiere ticket filled the column and the
  // next one no longer peeked: it reads as a rail at every phone width
  test('the next premiere ticket peeks', async ({ context, page }) => {
    await signInAs(context, 'alex');
    await page.goto('/');
    await pageSettled(page);
    const tickets = page
      .locator('#premieres-viewer-rail')
      .filter({ visible: true })
      .locator('> li');
    await expect(tickets.nth(1)).toBeAttached();
    const second = await tickets.nth(1).boundingBox();
    const room = (await clientSize(page)).width;
    expect(second?.x ?? room).toBeLessThanOrEqual(room - 12);
  });
});

test.describe('home overflow at 1440px', () => {
  test.use({ viewport: { height: 900, width: 1440 } });

  test('signed in', async ({ context, page }) => {
    await signInAs(context, 'kit');
    await setLibraryHint(context, 'kit', [136315]);
    await page.goto('/');
    await expect(page.locator('[data-slot="continue"]')).toBeVisible();
    await expectNoOverflow(page);
  });
});

// "Open Avatar: The Last Airbender" once ran under a card's pager at 800,
// and out of the card at 320
for (const width of [320, 800]) {
  test.describe(`home overflow at ${width}px`, () => {
    test.use({ viewport: { height: 900, width } });

    test('the longest name', async ({ page }) => {
      await phoneScrollbars(page, width);
      await page.goto('/');
      await expect(
        page.getByRole('heading', { level: 2, name: HOME_TITLE['whats-on'] }),
      ).toBeVisible();
      await pageSettled(page);
      await lengthenTitles(page);
      for (const slot of ['stills', 'whats-on']) {
        const open = page
          .locator(`[data-slot="${slot}"]`)
          .getByRole('link', { exact: true, name: `Open ${LONGEST_TITLE}` });
        await expect(open).toBeVisible();
      }
      await expectNoOverflow(page);
    });
  });
}
