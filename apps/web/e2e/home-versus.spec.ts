import { signInAs, stubFault } from './helpers/session';
import { expect, test } from './helpers/test';

/**
 * Versus, the toy of the day, signed in. Sun 15 Nov 2026 plans it for
 * everyone (not an If you liked X day), so the page is pinned there through
 * `/dev/home?day=` (served in the e2e build only). The card's taps, Another
 * pair, Watchlist and the signed-out prompt are
 * `toy/versus/VersusDeck.test.tsx`'s; which pairs a viewer is dealt is
 * `data/rows.test.ts`'s. Only the cached heading's signed-in line, revealed
 * before the first paint, needs the browser.
 */
const DAY = '/dev/home?day=2026-11-15';

test('signed in, the heading says the viewer has seen neither', async ({
  context,
  page,
}) => {
  await signInAs(context, 'alex');
  // a known library the deck has pairs new to (the server deals from it)
  await stubFault('alex', {
    body: { favorites: [], inProgress: [136315], watched: [], watchlist: [] },
    mode: 'answer',
    path: '/me/library-ids',
  });
  await page.goto(DAY);
  await expect(
    page.getByRole('region', { name: 'Versus' }).getByRole('heading', {
      level: 2,
      name: 'Similar, and you haven’t seen either. Which first?',
    }),
  ).toBeVisible();
});
