import { expect, type Page, test } from '@playwright/test';

import {
  findOverflow,
  formatProblems,
  openCappedLists,
} from './helpers/overflow';
import { type StubViewer, signInAs } from './helpers/session';
import { fontsSettled, pageSettled, phoneScrollbars } from './helpers/viewport';

/**
 * The profile holds real, heavy data: no sideways scroll, no text outside its
 * card, no value cut without an ellipsis. Each case is kept at the width and
 * on the data where a bug was, with the commit that fixed it.
 */

// 360: the lane header's link ran out of its card and Almost done clipped
// a long time (6227d1862); Catching up's third chip ran into +N (f764e1aeb)
const CASES: ReadonlyArray<
  Readonly<{
    name: string;
    path: string;
    viewer: StubViewer;
    width: number;
    open?: true;
  }>
> = [
  {
    name: 'heavy owner',
    open: true,
    path: '/u/marathonwatcher-2026',
    viewer: 'marathonwatcher-2026',
    width: 360,
  },
];

/** Every block has arrived: the last one is on the page and nothing loads */
async function arrived(page: Page) {
  await expect(
    page.getByRole('heading', { name: 'Recently watched' }),
  ).toBeVisible();
  await pageSettled(page);
}

test.describe('profile overflow', () => {
  for (const { name, open, path, viewer, width } of CASES) {
    test(`${name} at ${width}px`, async ({ context, page }) => {
      await page.setViewportSize({ height: width < 500 ? 844 : 900, width });
      await phoneScrollbars(page, width);
      await signInAs(context, viewer);
      await page.goto(path);
      await arrived(page);
      const problems = await findOverflow(page);
      expect(problems, formatProblems(problems)).toEqual([]);
      if (open) {
        await openCappedLists(page);
        const opened = await findOverflow(page);
        expect(opened, formatProblems(opened)).toEqual([]);
      }
    });
  }
});

// Beside the sidebar at tablet width the Recently watched
// tiles once shrank to a fifth of ~370px while their code chips did not,
// and the header's arrows pushed "History" past the column (69e8afcb6). Tablets have no
// sidebar; 1024 is the narrowest column beside it. The scan above skips
// rails (scrollers), so the tile and the header are measured here.
for (const width of [1024] as const) {
  test(`Recently watched keeps chips in their tiles and History in the column at ${width}px`, async ({
    context,
    page,
  }) => {
    await page.setViewportSize({ height: 900, width });
    await phoneScrollbars(page, width);
    await signInAs(context, 'marathonwatcher-2026');
    await page.goto('/u/marathonwatcher-2026');
    await arrived(page);
    const section = page.locator('section[aria-labelledby="recently-watched"]');
    const tooWide = await section
      .locator('#recently-watched-rail > li')
      .evaluateAll((slots) =>
        slots.flatMap((slot) => {
          const tile = slot.getBoundingClientRect();
          return Array.from(slot.querySelectorAll('span'))
            .filter(
              (chip) =>
                chip.childElementCount === 0 &&
                /^S\d+E\d+/.test(chip.textContent ?? ''),
            )
            .map((chip) => chip.getBoundingClientRect())
            .filter((chip) => chip.width > tile.width + 1)
            .map((chip) => `${chip.width}px chip in a ${tile.width}px tile`);
        }),
      );
    expect(tooWide).toEqual([]);
    const column = await section.boundingBox();
    const history = await section
      .getByRole('link', { name: 'History' })
      .boundingBox();
    expect(column && history).toBeTruthy();
    if (column && history) {
      expect(history.x + history.width).toBeLessThanOrEqual(
        column.x + column.width + 1,
      );
    }
  });
}

// At tablet width (no sidebar below lg) a title keeps room to
// be read: it once got about 44px, a few letters and an ellipsis (f764e1aeb)
test('History at 800px leaves every row title room', async ({
  context,
  page,
}) => {
  await page.setViewportSize({ height: 900, width: 800 });
  await signInAs(context, 'marathonwatcher-2026');
  await page.goto('/u/marathonwatcher-2026/history');
  await fontsSettled(page);
  const rows = page.locator('[data-diary-row]');
  await expect(rows.first()).toBeVisible();
  // its title column keeps a share of the row (100px of ~736 at 800),
  // whatever the scrollbar takes
  const shares = await rows.evaluateAll((nodes) =>
    nodes.slice(0, 20).map((row) => {
      const title = row.querySelector('.truncate')?.parentElement;
      return (
        (title?.getBoundingClientRect().width ?? 0) /
        row.getBoundingClientRect().width
      );
    }),
  );
  expect(Math.min(...shares), shares.join(', ')).toBeGreaterThanOrEqual(0.135);
});

// A run's "N episodes" toggle and a visitor's + once
// shared the code line's width: the code ran under the toggle (390), the
// runtime and "Marked in one go" under it and the + (800), the title cut to
// three letters. No two of a row's parts may overlap (bf374a41f).
for (const width of [390, 800] as const) {
  for (const viewer of ['alex'] as const) {
    test(`History rows as ${viewer} keep their parts apart at ${width}px`, async ({
      context,
      page,
    }) => {
      await page.setViewportSize({ height: width < 500 ? 844 : 900, width });
      await phoneScrollbars(page, width);
      await signInAs(context, viewer);
      await page.goto('/u/marathonwatcher-2026/history');
      const rows = page.locator('[data-diary-row]');
      await expect(rows.first()).toBeVisible();
      await pageSettled(page);
      const clashes = await rows.evaluateAll((nodes) =>
        nodes.slice(0, 30).flatMap((row) => {
          const grid = row.firstElementChild;
          if (!grid) return [];
          const parts = Array.from(
            grid.querySelectorAll('a, button, span, b, div'),
          ).filter((node) => {
            if (node.childElementCount > 0 && node.tagName !== 'BUTTON') {
              return false;
            }
            const box = node.getBoundingClientRect();
            const style = getComputedStyle(node);
            return (
              box.width > 0 &&
              box.height > 0 &&
              style.visibility !== 'hidden' &&
              Number(style.opacity) > 0.15 &&
              (node.textContent ?? '').trim() !== ''
            );
          });
          const clipper = (node: Element) =>
            node.closest('[class*="overflow-clip"]');
          const shown = parts.filter((node) => {
            const box = node.getBoundingClientRect();
            const clip = clipper(node)?.getBoundingClientRect();
            return !clip || box.top < clip.bottom - 1;
          });
          const found: string[] = [];
          for (let a = 0; a < shown.length; a += 1) {
            for (let b = a + 1; b < shown.length; b += 1) {
              const one = shown[a];
              const two = shown[b];
              if (!one || !two || one.contains(two) || two.contains(one)) {
                continue;
              }
              const x = one.getBoundingClientRect();
              const y = two.getBoundingClientRect();
              const overlapX =
                Math.min(x.right, y.right) - Math.max(x.left, y.left);
              const overlapY =
                Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top);
              if (overlapX > 1 && overlapY > 1) {
                found.push(
                  `"${one.textContent?.trim()}" over "${two.textContent?.trim()}"`,
                );
              }
            }
          }
          return found;
        }),
      );
      expect(clashes).toEqual([]);
    });
  }
}

// Phones: a row's title has the row's width before its secondary facts
// (Almost done's "1 to go", Paused's Keep and Hide, Coming up's service logo
// and "31 days to go"): Coming up's titles were cut beside them (5b8c935d7).
// A Library tile's fact drops whole or ends with an ellipsis, never cut
// mid-word; the facts once ran 52px out of the grid (be8aaf207, a5d8b466b).
for (const width of [360] as const) {
  test(`phone lanes: titles before facts at ${width}px`, async ({
    context,
    page,
  }) => {
    await page.setViewportSize({ height: 844, width });
    await phoneScrollbars(page, width);
    await signInAs(context, 'marathonwatcher-2026');
    await page.goto('/u/marathonwatcher-2026');
    await arrived(page);
    // titles: whole, or cut only after most of the row
    const cut = await page.evaluate(() =>
      Array.from(
        document.querySelectorAll(
          [
            'section[aria-labelledby="almost-done"] a.truncate',
            'section[aria-labelledby="paused"] a.truncate',
            'section[aria-labelledby="v3-cu"] span.truncate.font-semibold',
          ].join(', '),
        ),
      )
        .filter((title) => title.scrollWidth > title.clientWidth + 1)
        // a cut title has its line to itself: nothing else in the row is
        // drawn beside it (a 360 row's text column is ~116-136px, all of it
        // the title's)
        .filter((title) => {
          const t = title.getBoundingClientRect();
          const row = title.parentElement?.closest(
            'a, div.grid, div.flex.items-center',
          );
          return Array.from(row?.querySelectorAll('*') ?? []).some((other) => {
            if (
              other === title ||
              other.contains(title) ||
              title.contains(other)
            ) {
              return false;
            }
            const o = other.getBoundingClientRect();
            const style = getComputedStyle(other);
            return (
              o.width > 0 &&
              style.visibility !== 'hidden' &&
              other.childElementCount === 0 &&
              (other.tagName === 'IMG' ||
                (other.textContent ?? '').trim() !== '') &&
              o.left >= t.right - 1 &&
              o.top < t.bottom &&
              o.bottom > t.top
            );
          });
        })
        .map((title) => `${title.textContent} beside a fact`),
    );
    expect(cut).toEqual([]);
  });

  for (const shelf of ['watching'] as const) {
    test(`Library ${shelf} tiles keep their facts whole at ${width}px`, async ({
      context,
      page,
    }) => {
      await page.setViewportSize({ height: 844, width });
      await phoneScrollbars(page, width);
      await signInAs(context, 'marathonwatcher-2026');
      await page.goto(`/u/marathonwatcher-2026/library/${shelf}`);
      await expect(
        page.locator('[data-slot="library-tile"]').first(),
      ).toBeVisible();
      await pageSettled(page);
      const problems = await findOverflow(page);
      expect(problems, formatProblems(problems)).toEqual([]);
      // a shown fact is whole or ends in an ellipsis after a readable stretch
      const fragments = await page
        .locator('[data-slot="library-tile"]')
        .evaluateAll((tiles) =>
          tiles.slice(0, 12).flatMap((tile) =>
            Array.from(tile.querySelectorAll('span.text-ellipsis'))
              .filter((text) => {
                const line = text.closest('.overflow-clip');
                if (!line) return false;
                const box = text.getBoundingClientRect();
                return box.top < line.getBoundingClientRect().bottom;
              })
              .filter((text) => text.scrollWidth > text.clientWidth + 1)
              .filter((text) => text.clientWidth < 60)
              .map((text) => `${text.textContent} in ${text.clientWidth}px`),
          ),
        );
      expect(fragments).toEqual([]);
    });
  }
}
