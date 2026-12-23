import { findOverflow, formatProblems } from './helpers/overflow';
import { setLibraryHint, signInAs } from './helpers/session';
import { expect, type Page, test } from './helpers/test';
import {
  clientSize,
  layoutSettled,
  pageSettled,
  phoneScrollbars,
} from './helpers/viewport';

/**
 * Home holds its text on a small phone and at 1440 (`helpers/overflow.ts`):
 * no sideways scroll, no text outside its card, no value cut without an
 * ellipsis, no control under something else. Each phone check is a layout
 * bug Home had; 1440 is the page kind's one desktop width.
 *
 * The moments rotate by day, so the page is pinned to days that draw the
 * kinds checked (`/dev/home?day=`, served in this build only: it compiles
 * in Next's testing API), not today's two. 800 keeps the long-title day
 * that once ran under Did you know's pager there.
 */

/** Sun 6 Dec 2026 signed out: One season in stills and Where are they set? */
const SIGNED_OUT_DAY = {
  day: '2026-12-06',
  feature: 'One season in stills',
  toy: 'Where are they set?',
} as const;
/** Sat 14 Nov 2026, signed in: Did you know and If you liked X */
const SIGNED_IN_DAY = '2026-11-14';

/**
 * Thu 5 Nov 2026: Did you know with the longest real titles
 * (`fixtures/home/longTitles.ts`; "Open Avatar: The Last Airbender" once ran
 * under its pager at 800). Signed out: the toy is the shared one.
 */
const LONG_TITLE_DAY = {
  day: '2026-11-05',
  feature: 'Did you know',
} as const;
/** Wed 4 Nov 2026, signed out: Where are they set? with the longest titles */
const LONG_TOY_DAY = { day: '2026-11-04', toy: 'Where are they set?' } as const;

/** Every section has streamed in and the images are settled */
async function arrived(page: Page) {
  await pageSettled(page);
}

const heading = (page: Page, name: string | RegExp) =>
  page.getByRole('heading', { level: 2, name }).first();

test.describe('home overflow at 360px', () => {
  test.use({ viewport: { height: 844, width: 360 } });
  test.beforeEach(async ({ page }) => {
    await phoneScrollbars(page, 360);
  });

  // a picked place's hidden label widened the page past a phone's screen
  test(`${SIGNED_OUT_DAY.day} signed out`, async ({ page }) => {
    await page.goto(`/dev/home?day=${SIGNED_OUT_DAY.day}`);
    await expect(heading(page, SIGNED_OUT_DAY.feature)).toBeVisible();
    await expect(heading(page, SIGNED_OUT_DAY.toy)).toBeVisible();
    await arrived(page);
    const problems = await findOverflow(page);
    expect(problems, formatProblems(problems)).toEqual([]);
  });

  // the heavy viewer (`marathonwatcher-2026`): long titles, a 1,048-episode
  // season in the tile, a 26-episode season in the lane row (the
  // tile and the row once set the page 429px wide on a phone)
  test('heavy viewer signed in', async ({ context, page }) => {
    await signInAs(context, 'marathonwatcher-2026');
    await page.goto(`/dev/home?day=${SIGNED_IN_DAY}`);
    await expect(page.locator('[data-slot="continue"]')).toBeVisible();
    await arrived(page);
    const problems = await findOverflow(page);
    expect(problems, formatProblems(problems)).toEqual([]);
  });

  // Posters stay inside their card on a phone: the picker's fan is
  // clipped by its card (its outer posters run under the card's edges by
  // design) and If you liked's row stays in the card's padding (it was
  // cut by the card's rounded edge)
  test('posters stay inside their cards', async ({ context, page }) => {
    await signInAs(context, 'alex');
    await page.goto('/dev/home?day=2026-11-10');
    await expect(heading(page, /^If you liked /)).toBeVisible();
    await arrived(page);
    const outside = await page.evaluate(() => {
      const out: string[] = [];
      const inside = (
        name: string,
        box: DOMRect,
        card: Element,
        inset: number,
      ) => {
        const edge = card.getBoundingClientRect();
        if (
          box.left < edge.left + inset - 0.5 ||
          box.right > edge.right - inset + 0.5
        ) {
          out.push(
            `${name}: ${Math.round(box.left)}–${Math.round(box.right)} in ${Math.round(edge.left + inset)}–${Math.round(edge.right - inset)}`,
          );
        }
      };
      // the picker's fan runs under its card's edges on purpose, as a
      // hand of cards does: the card clips it and stays in the column
      // the deck on screen (a shared copy may still sit hidden in the shell)
      const pick = [
        ...document.querySelectorAll('[data-slot="pick-one"]'),
      ].find((element) => element.getClientRects().length > 0);
      const panel = pick?.firstElementChild;
      const fan = panel?.querySelector('.origin-top');
      if (!pick || !panel || !fan?.children.length) out.push('no pick fan');
      else {
        const clip = getComputedStyle(panel).overflowX;
        if (clip !== 'hidden' && clip !== 'clip') {
          out.push(`pick card does not clip its fan (${clip})`);
        }
        inside('pick card', panel.getBoundingClientRect(), pick, 0);
        const edge = panel.getBoundingClientRect();
        for (const poster of fan.children) {
          const box = poster.getBoundingClientRect();
          if (box.top < edge.top || box.bottom > edge.bottom) {
            out.push(
              `pick poster: ${Math.round(box.top)}–${Math.round(box.bottom)} outside the card's ${Math.round(edge.top)}–${Math.round(edge.bottom)}`,
            );
          }
        }
      }
      // the card is the section its label names; the row follows its subline
      const card = document.querySelector(
        'section[aria-label^="If you liked"]',
      );
      const row = card?.querySelector('h3')?.nextElementSibling;
      if (!card || !row) out.push('no If you liked card');
      else inside('If you liked row', row.getBoundingClientRect(), card, 16);
      return out;
    });
    expect(outside).toEqual([]);
  });

  // At 360 the 328px premiere ticket filled the column and the
  // next one no longer peeked: it reads as a rail at every phone width
  test('the next premiere ticket peeks', async ({ context, page }) => {
    await signInAs(context, 'alex');
    await page.goto('/');
    await arrived(page);
    const tickets = page
      .locator('#premieres-viewer-rail')
      .filter({ visible: true })
      .locator('> li');
    await expect(tickets.nth(1)).toBeAttached();
    const second = await tickets.nth(1).boundingBox();
    const room = (await clientSize(page)).width;
    expect(second?.x ?? room).toBeLessThanOrEqual(room - 12);
  });

  // the preview page itself, where every block and its placeholder sit
  // one under the other (the Binge and Where are they set? placeholders'
  // buttons once didn't shrink, 56px past a 360 screen)
  test('/dev/home itself', async ({ page }) => {
    await page.goto('/dev/home');
    await expect(page.locator('#toy-ghost-versus')).toBeAttached();
    await layoutSettled(page);
    const wider = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(wider).toBeLessThanOrEqual(0);
  });
});

// The desktop layouts: If you liked's row stops scrolling from xl (it ran
// past the page where that began too early), Did you know's text sits
// beside its pager from lg
test.describe('home overflow at 1440px', () => {
  test.use({ viewport: { height: 900, width: 1440 } });

  test(`${SIGNED_IN_DAY} signed in`, async ({ context, page }) => {
    await signInAs(context, 'kit');
    await setLibraryHint(context, 'kit', [136315]);
    await page.goto(`/dev/home?day=${SIGNED_IN_DAY}`);
    await expect(page.locator('[data-slot="continue"]')).toBeVisible();
    await expect(heading(page, 'Did you know')).toBeVisible();
    await expect(heading(page, /^If you liked /)).toBeVisible();
    await arrived(page);
    const problems = await findOverflow(page);
    expect(problems, formatProblems(problems)).toEqual([]);
  });
});

// Did you know's dots sit top right opposite its label ("Did you know"),
// centred on the label's line in the card's 16px right padding, while
// "Open {series}" sits bottom left with the card's full width to itself.
// 15 Dec 2026: the dots' title opened above them, past the card's top, and
// the card clipped it: it opens below them, inside the card.
test.describe('home overflow at 320px', () => {
  test.use({ viewport: { height: 844, width: 320 } });
  test.beforeEach(async ({ page }) => {
    await phoneScrollbars(page, 320);
  });

  test(`${LONG_TITLE_DAY.day} long titles: Did you know's pager`, async ({
    page,
  }) => {
    await page.goto(`/dev/home?day=${LONG_TITLE_DAY.day}`);
    await expect(heading(page, LONG_TITLE_DAY.feature)).toBeVisible();
    await arrived(page);
    const problems = await findOverflow(page);
    expect(problems, formatProblems(problems)).toEqual([]);
    const header = await page
      .getByRole('region', { name: LONG_TITLE_DAY.feature })
      .first()
      .evaluate((deck) => {
        const card = deck.getBoundingClientRect();
        const label = deck.querySelector('h2');
        const row = deck.querySelector('[data-page-dots]');
        const dots = row?.firstElementChild;
        if (!label || !row || !dots) {
          return null;
        }
        const labelBox = label.getBoundingClientRect();
        const target = row.getBoundingClientRect();
        const drawn = dots.getBoundingClientRect();
        const middle = (box: DOMRect) => box.top + box.height / 2;
        return {
          // the label ends before the dots' target begins
          clear: Math.round(target.left - labelBox.right),
          dotsRightInset: Math.round(card.right - drawn.right),
          misaligned: Math.round(Math.abs(middle(labelBox) - middle(drawn))),
        };
      });
    expect(header).not.toBeNull();
    expect(header?.misaligned).toBeLessThanOrEqual(1);
    expect(header?.dotsRightInset).toBe(16);
    expect(header?.clear).toBeGreaterThanOrEqual(0);

    // the keyboard shows the title at once: each fact's, in turn
    const deck = page
      .getByRole('region', { name: LONG_TITLE_DAY.feature })
      .first();
    const dots = deck.getByRole('slider', { name: 'Facts' });
    const tip = dots.locator(':scope > [aria-hidden="true"]');
    const count = Number(await dots.getAttribute('aria-valuemax'));
    await dots.focus();
    await page.keyboard.press('Home');
    for (let fact = 1; fact <= count; fact += 1) {
      await expect(dots).toHaveAttribute('aria-valuenow', String(fact));
      await expect(tip).toBeVisible();
      const outside = await deck.evaluate((card) => {
        const box = card.getBoundingClientRect();
        const title = card
          .querySelector('[data-page-dots] > [aria-hidden="true"]')
          ?.getBoundingClientRect();
        return title
          ? {
              bottom: Math.round(title.bottom - box.bottom),
              left: Math.round(box.left - title.left),
              right: Math.round(title.right - box.right),
              top: Math.round(box.top - title.top),
            }
          : null;
      });
      expect(outside, `fact ${fact}`).not.toBeNull();
      for (const [side, by] of Object.entries(outside ?? {})) {
        expect(
          by,
          `fact ${fact}'s title leaves the card at its ${side}`,
        ).toBeLessThanOrEqual(0);
      }
      await page.keyboard.press('ArrowRight');
    }
  });
});

// Did you know's text ran under its pager at 800 with the longest real
// titles
test.describe('home overflow at 800px', () => {
  test.use({ viewport: { height: 900, width: 800 } });

  for (const { day, moment } of [
    { day: LONG_TITLE_DAY.day, moment: LONG_TITLE_DAY.feature },
    { day: LONG_TOY_DAY.day, moment: LONG_TOY_DAY.toy },
  ]) {
    test(`${day} long titles: ${moment}`, async ({ page }) => {
      await page.goto(`/dev/home?day=${day}`);
      await expect(heading(page, moment)).toBeVisible();
      await arrived(page);
      const problems = await findOverflow(page);
      expect(problems, formatProblems(problems)).toEqual([]);
    });
  }
});
