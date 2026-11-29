import { expect, type Page, test } from '@playwright/test';

import { expectHydrated } from './helpers';
import { signInAs } from './helpers/session';

/**
 * The Binge calculator, the feature of Mon 9 Nov 2026, pinned through
 * `/dev/home?day=` (served in the e2e build only). The stub
 * (`fixtures/home/feature.ts`) offers Dark, The Wire, Peaky Blinders and
 * Fleabag; nina starts with an empty library.
 */
const DAY = '/dev/home?day=2026-11-09';

const card = (page: Page) =>
  page.getByRole('region', { name: 'Binge calculator' });
const choice = (page: Page, title: string) =>
  card(page).getByRole('button', { exact: true, name: title });

test('signed in: a show put on the watchlist stays while you look, and is not offered on the next visit', async ({
  context,
  page,
}) => {
  await signInAs(context, 'nina');
  await page.goto(DAY);
  await expect(choice(page, 'Dark')).toHaveAttribute('aria-pressed', 'true');

  const add = card(page).getByRole('button', {
    name: 'Add Dark to your watchlist',
  });
  await expectHydrated(add);
  // the server action's answer: the write saved, nothing left to settle
  const saved = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      'next-action' in response.request().headers(),
  );
  await add.click();
  await saved;
  await expect(
    card(page).getByRole('button', { name: 'Remove Dark from your watchlist' }),
  ).toBeVisible();
  // nothing is taken away under the pointer, also once the write saved
  await expect(choice(page, 'Dark')).toHaveAttribute('aria-pressed', 'true');

  await page.reload();
  await expect(choice(page, 'The Wire')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(choice(page, 'Dark')).toHaveCount(0);
});
