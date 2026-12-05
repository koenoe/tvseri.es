import { expectHydrated, open } from './helpers';
import { isAction, watchRequests } from './helpers/network';
import { signInAs } from './helpers/session';
import {
  episodes,
  progress,
  seasonLine,
  seasonSelect,
} from './helpers/showPage';
import { expect, type Page, test } from './helpers/test';

/**
 * Every test signs in to its own copy of the stub's state (`signInAs`), so the
 * writing tests mark freely and run in parallel. They use The Long Run (900002,
 * which alex hasn't started).
 */
const BEAR = '/136315/the-bear';
const LONG_RUN = '/900002/the-long-run';

test.beforeEach(async ({ context }) => {
  await signInAs(context, 'alex');
});

const segmentCentres = (page: Page) =>
  seasonLine(page)
    .locator('button')
    .evaluateAll((segments) =>
      segments.map((segment) => {
        const box = segment.getBoundingClientRect();
        return [box.left + box.width / 2, box.top + box.height / 2] as const;
      }),
    );

/**
 * Streamed content waits in a hidden template until React swaps it in, and
 * `getByText` also matches that copy: scope to the page and take the first, so
 * a mid-swap frame is never a strict-mode violation.
 */
const nextUp = (page: Page, label: RegExp) =>
  page.getByTestId('route-show').getByText(label).first();

/**
 * The segments' centres once two reads 100 ms apart agree: images and streamed
 * parts can still move the line a moment after it is visible, and a drag
 * aimed at a moving target lands on the wrong segment.
 */
async function settledCentres(page: Page) {
  let previous = '';
  await expect
    .poll(
      async () => {
        const current = JSON.stringify(await segmentCentres(page));
        const same = current === previous;
        previous = current;
        return same;
      },
      { intervals: [100] },
    )
    .toBe(true);
  return segmentCentres(page);
}

async function openLongRun(page: Page) {
  await open(page, LONG_RUN);
  await expect(page.getByText('10 episodes').first()).toBeVisible();
  await expect(nextUp(page, /Next up · S01E01/)).toBeVisible();
  // The section is a streamed hole that hydrates after the header (what
  // `open` waits for): on a busy machine a key press can land before React
  // has its handlers. Wait for the live season select to be hydrated.
  await expect
    .poll(() =>
      seasonSelect(page).evaluate((element) =>
        Object.keys(element).some((key) => key.startsWith('__reactFiber')),
      ),
    )
    .toBe(true);
}

test('switches to the viewer’s Next-up season without a fetch; ?season wins over it', async ({
  page,
}) => {
  const seasonFetches: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/api/series/136315/season/3')) {
      seasonFetches.push(request.url());
    }
  });
  await page.goto(BEAR);
  // asserted once the select has hydrated: the server's season holds, the
  // client never switches it (it once switched after hydration)
  await expectHydrated(seasonSelect(page));
  await expect(seasonSelect(page)).toHaveText('Season 3');
  await expect(nextUp(page, /Next up · S03E\d{2}/)).toBeVisible();
  expect(seasonFetches).toEqual([]);

  // ?season is a URL input: it needs a load of its own
  await open(page, `${BEAR}?season=1`);
  await expectHydrated(seasonSelect(page));
  await expect(seasonSelect(page)).toHaveText('Season 1');
  // on the page itself: the streamed copy waiting to be swapped in also
  // holds the line for a moment, outside the page's root and hidden
  await expect(
    page.getByTestId('route-show').getByText('8 episodes', { exact: true }),
  ).toBeVisible();
});

test('the viewer’s progress, season and marks are in the HTML, before any JS', async ({
  page,
}) => {
  // No JS chunk loads: React's inline script alone reveals the viewer holes,
  // so what shows is what the first paint shows (nothing fills in later).
  await page.route('**/_next/static/chunks/**', (route) => route.abort());
  await page.goto(BEAR);
  await expect(progress(page)).toContainText('21 watched');
  await expect(page.locator('[data-placeholder="progress"]')).toBeHidden();
  await expect(seasonSelect(page)).toHaveText('Season 3');
  await expect(episodes(page).getByText('Next up · S03E05')).toBeVisible();
  await expect(episodes(page).getByText(/^4 of \d+ watched$/)).toBeVisible();
  await expect(
    episodes(page).getByText('Mark S03E05 watched', { exact: true }).first(),
  ).toBeVisible();
  await expect(
    episodes(page).locator('[data-episode-tile="S01E01"]'),
  ).toHaveCount(0);
});

/**
 * `?season` (a shared season or episode link) is the server's season too: the
 * wall never paints the viewer's own season first and switches once the page
 * hydrates. The sheet's `&season` (`?history`) is the sheet's, not the wall's.
 */
for (const [query, season] of [
  ['?season=2&episode=6', 'Season 2'],
  ['?history&season=1', 'Season 3'],
  ['?season=9', 'Season 3'],
] as const) {
  test(`${query}: the wall's season is in the HTML, before any JS`, async ({
    page,
  }) => {
    await page.route('**/_next/static/chunks/**', (route) => route.abort());
    await page.goto(`${BEAR}${query}`);
    // the viewer's wall, not the shell's signed-out one it replaces
    await expect(page.locator('[data-slot="episodes"]')).toBeVisible();
    await expect(seasonSelect(page)).toHaveText(season);
  });
}

test('the season line: a tap toggles one episode, a drag paints a run with one toast, Undo takes it back', async ({
  page,
}) => {
  await openLongRun(page);
  const segment = seasonLine(page).locator('button').nth(5);
  const saved = page.waitForResponse(
    (response) => response.request().headers()['next-action'] !== undefined,
  );
  await segment.click();
  await expect(page.getByText('1 of 10 watched')).toBeVisible();
  // A segment is inert while its own write is out (a tap then does
  // nothing, by design). The write settles after its response has been
  // read, a moment after the response arrives, longer on a busy machine,
  // and the page shows nothing for it: tap again only while the episode
  // is still marked, so a tap that landed is never repeated.
  await (await saved).finished();
  const unmark = watchRequests(page, isAction);
  await expect(async () => {
    if (/Unmark$/.test((await segment.getAttribute('aria-label')) ?? '')) {
      await segment.click();
    }
    await expect(page.getByText('5h 25m', { exact: true })).toBeVisible({
      timeout: 1000,
    });
  }).toPass({ timeout: 10_000 });
  // the drag starts on the segment just unmarked: its write answered first
  await unmark.settled({ atLeast: 1 });

  await seasonLine(page).scrollIntoViewIfNeeded();
  const centres = await settledCentres(page);
  const [fromX, y] = centres[5]!;
  const [toX] = centres[8]!;
  await page.mouse.move(fromX, y);
  await page.mouse.down();
  for (let step = 1; step <= 10; step += 1) {
    await page.mouse.move(fromX + ((toX - fromX) * step) / 10, y);
  }
  await expect(page.getByText('Mark E06–E09', { exact: true })).toBeVisible();
  await page.mouse.up();
  const run = page
    .locator('[data-sonner-toast]')
    .filter({ hasText: 'Marked S01E06–S01E09 · Just now' });
  await expect(run).toBeVisible();
  await expect(page.getByText('4 of 10 watched')).toBeVisible();
  // the taps' toasts may still be up: the run's own Undo
  await run.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByText('5h 25m', { exact: true })).toBeVisible();
  await expect(page.getByText('4 of 10 watched')).toHaveCount(0);
});

test('the season select works from the keyboard', async ({ page }) => {
  await openLongRun(page);
  const trigger = seasonSelect(page);
  await expect(trigger).toHaveText('Season 1');
  await trigger.focus();
  await page.keyboard.press('ArrowDown');
  const listbox = page.getByRole('listbox', { name: 'Seasons' });
  await expect(listbox).toBeVisible();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  const active = await trigger.getAttribute('aria-activedescendant');
  await expect(listbox.locator(`[id="${active}"]`)).toHaveAccessibleName(
    /^Season 3/,
  );
  await page.keyboard.press('Enter');
  await expect(trigger).toHaveText('Season 3');
  await expect(trigger).toBeFocused();
  await expect(page).toHaveURL(/\?season=3$/);
  // Tab walks through the panel (Continue, "Go to season") and, once focus
  // leaves the select, closes it.
  await page.keyboard.press('ArrowDown');
  await expect(listbox).toBeVisible();
  for (let tab = 0; tab < 4 && (await listbox.isVisible()); tab += 1) {
    await page.keyboard.press('Tab');
  }
  expect(
    await page.evaluate(
      () => !document.activeElement?.closest('[role="listbox"], .static'),
    ),
  ).toBe(true);
  await expect(listbox).toBeHidden();
});
