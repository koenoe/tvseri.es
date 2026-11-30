import { expect, type Page, test } from '@playwright/test';

import { signInAs, stubFault } from './helpers/session';

/**
 * No show twice on Home (`src/app/(site)/_home/data/rows.ts`): each row
 * skips what a row above it draws and draws further down its own list.
 * Sun 15 Nov 2026 (Versus), pinned through `/dev/home?day=` (the e2e build
 * only): the stub's lists share shows, as the API's do (the spotlight's
 * trending The White Lotus and Barry premiere soon).
 */
const DAY = '/dev/home?day=2026-11-15';

/** The shows each section links to, top to bottom (a section's own repeats are one) */
const showsBySection = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('[data-testid="route-home"] [data-slot]')]
      .filter((slot) => !slot.parentElement?.closest('[data-slot]'))
      .filter((slot) => slot.getClientRects().length > 0)
      .map((slot) => ({
        ids: [
          ...new Set(
            [...slot.querySelectorAll('a[href]')]
              .map((link) => /^\/(\d+)\//.exec(link.getAttribute('href') ?? ''))
              .filter((match) => match !== null)
              .map((match) => Number(match[1])),
          ),
        ],
        slot: slot.getAttribute('data-slot') ?? '',
      })),
  );

/**
 * The viewer's own state, in their order: it may repeat a show above it
 * (Continue watching's show airs this week), but no row below repeats it
 */
const OWN = new Set(['continue', 'this-week']);

const repeats = (sections: Awaited<ReturnType<typeof showsBySection>>) => {
  const seen = new Map<number, string>();
  const found: string[] = [];
  for (const { ids, slot } of sections) {
    for (const id of ids) {
      const above = seen.get(id);
      if (above && !OWN.has(slot)) {
        found.push(`${id}: ${above} and ${slot}`);
      } else {
        seen.set(id, slot);
      }
    }
  }
  return found;
};

/**
 * The page has streamed in: Home is on screen (the preview's own fallback is
 * a bare block, no placeholder: CI read the page before it) and no
 * placeholder is left
 */
const arrived = async (page: Page) => {
  await expect(page.getByTestId('route-home')).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          [...document.querySelectorAll('[data-placeholder]')].filter(
            (element) => element.getClientRects().length > 0,
          ).length,
      ),
    )
    .toBe(0);
};

// Home drew the same series in several rows
test('no show twice on Home, signed out and signed in', async ({
  context,
  page,
}) => {
  await page.goto(DAY);
  await arrived(page);
  const signedOut = await showsBySection(page);
  expect(signedOut.length).toBeGreaterThan(5);
  expect(repeats(signedOut)).toEqual([]);

  // signed in: their finished and watchlisted shows leave the shared rows,
  // which draw the next ones, still never a show twice
  const topPicks = signedOut.find(({ slot }) => slot === 'top-picks')?.ids;
  const [finished, listed] = topPicks ?? [];
  await signInAs(context, 'alex');
  await stubFault('alex', {
    body: {
      favorites: [],
      inProgress: [],
      watched: [finished],
      watchlist: [listed],
    },
    mode: 'answer',
    path: '/me/library-ids',
  });
  await page.goto(DAY);
  await arrived(page);
  // the viewer's own Top Picks, streamed over the placeholder
  await expect
    .poll(
      async () =>
        (await showsBySection(page)).find(({ slot }) => slot === 'top-picks')
          ?.ids.length ?? 0,
    )
    .toBeGreaterThan(0);
  const signedIn = await showsBySection(page);
  expect(repeats(signedIn)).toEqual([]);
  const mine = signedIn.find(({ slot }) => slot === 'top-picks')?.ids ?? [];
  expect(mine).not.toContain(finished);
  expect(mine).not.toContain(listed);
});
