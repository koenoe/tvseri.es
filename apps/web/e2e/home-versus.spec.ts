import { expect, type Page, test } from '@playwright/test';

import { signInAs, stubFault } from './helpers/session';

/**
 * Versus, the toy of the day, signed in. Sun 15 Nov 2026 plans it for
 * everyone (not an If you liked X day), so the page is pinned there through
 * `/dev/home?day=` (served in the e2e build only). The stub's deck
 * (`fixtures/home/toy.ts`): Dark and Devs first; The Bear in the second
 * pair (the spec's library has it in progress). The card's taps, Another
 * pair and the signed-out prompt are `toy/versus/VersusDeck.test.tsx`'s.
 */
const DAY = '/dev/home?day=2026-11-15';

const card = (page: Page) => page.getByRole('region', { name: 'Versus' });
const poster = (page: Page, name: string) =>
  card(page).getByRole('button', { exact: true, name });
/**
 * The left poster's name: which pair is on screen (the names of the pairs
 * looked at stay mounted under it, only the shown one `data-shown`)
 */
const leftTitle = async (page: Page) =>
  (
    (await card(page)
      .locator('button[aria-pressed]')
      .first()
      .locator('[data-shown="true"]')
      .textContent()) ?? ''
  ).trim();
/** Holds every server action: list writes stay optimistic, nothing settles */
const holdWrites = (page: Page) =>
  page.route('**/*', (route) =>
    route.request().method() === 'POST' &&
    route.request().headers()['next-action']
      ? undefined
      : route.fallback(),
  );

test('signed in: the line says so, a pair already seen is left out, Watchlist adds', async ({
  context,
  page,
}) => {
  await signInAs(context, 'alex');
  await holdWrites(page);
  // the viewer's library: The Bear in progress (the rig's own viewers
  // track invented shows); the server deals the pairs from it
  await stubFault('alex', {
    body: { favorites: [], inProgress: [136315], watched: [], watchlist: [] },
    mode: 'answer',
    path: '/me/library-ids',
  });
  await page.goto(DAY);
  await expect(
    card(page).getByRole('heading', {
      level: 2,
      name: 'Similar, and you haven’t seen either. Which first?',
    }),
  ).toBeVisible();

  // five pairs: The Bear's is not among them
  const another = card(page).getByRole('button', { name: 'Another pair' });
  const firsts: string[] = [];
  for (let step = 0; step < 5; step++) {
    firsts.push(await leftTitle(page));
    await another.click();
  }
  expect(firsts).not.toContain('The Bear');
  expect(firsts[0]).toBe('Dark');
  await expect(poster(page, 'Dark')).toBeVisible();

  await poster(page, 'Dark').click();
  await card(page)
    .getByRole('button', { name: 'Add Dark to your watchlist' })
    .click();
  await expect(
    card(page).getByRole('button', {
      name: 'Remove Dark from your watchlist',
    }),
  ).toHaveAttribute('aria-pressed', 'true');
  // the pair stays while the viewer acts on it
  await expect(poster(page, 'Dark')).toHaveAttribute('aria-pressed', 'true');
});
