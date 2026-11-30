import { expect, type Page, test } from '@playwright/test';

import { expectHydrated } from './helpers';

/**
 * Connected by, the toy of the day. Tue 17 Nov
 * 2026 plans it for everyone (not an If you liked X day), so the page is
 * pinned there through `/dev/home?day=` (served in the e2e build only).
 * The stub (`fixtures/home/toy.ts`): signed out, three paths from Malcolm
 * in the Middle. Which paths a signed-in viewer gets is the plan's
 * (`data/rows.test.ts`).
 */
const DAY = '/dev/home?day=2026-11-17';

const card = (page: Page) => page.getByRole('region', { name: 'Connected by' });
const title = (page: Page) => card(page).getByRole('heading', { level: 3 });
const another = (page: Page) =>
  card(page).getByRole('button', { name: 'Another path' });

/** The titles "Another path" steps through, from the first back to it */
async function titles(page: Page, count: number) {
  const seen: string[] = [];
  for (let step = 0; step < count; step++) {
    seen.push(((await title(page).textContent()) ?? '').trim());
    await another(page).click();
  }
  return seen;
}

test('signed out: the day’s paths, two steps each, Another path the head’s only action', async ({
  page,
}) => {
  await page.goto(DAY);
  await expect(title(page)).toHaveText(
    'Malcolm in the Middle to Better Call Saul, in 2 steps',
  );
  // five nodes: show, person, show, person, show
  await expect(card(page).getByRole('link')).toHaveCount(5);
  // no Watchlist for the end: the card's one button is Another path
  await expect(
    card(page).getByRole('button').locator('visible=true'),
  ).toHaveText(['Another path']);
  // a click before the button hydrates does nothing
  await expectHydrated(another(page));

  expect(await titles(page, 4)).toEqual([
    'Malcolm in the Middle to Better Call Saul, in 2 steps',
    'Malcolm in the Middle to The Mandalorian, in 2 steps',
    'Malcolm in the Middle to Westworld, in 2 steps',
    'Malcolm in the Middle to Better Call Saul, in 2 steps',
  ]);
});
