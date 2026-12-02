import { consoleErrors } from './helpers/consoleErrors';
import { isAction, watchRequests } from './helpers/network';
import { signInAs } from './helpers/session';
import { progress } from './helpers/showPage';
import { expect, test } from './helpers/test';

/**
 * The signed-in show page end to end: no console or hydration errors, and a
 * mark survives Home → Back. Next re-runs the preserved page's effects with
 * its old payload, and that seed once undid the mark (seeds are versioned
 * since).
 */

const SHOW = '/136315/the-bear';

test.beforeEach(async ({ context }) => {
  await signInAs(context, 'alex');
});

test('a mark survives going Home and pressing Back, with no console or hydration error', async ({
  page,
}) => {
  const errors = consoleErrors(page);
  const writes = watchRequests(page, isAction);
  await page.goto(SHOW);
  await expect(progress(page)).toContainText('21 watched');

  await page
    .getByRole('button', { name: 'More actions for The Bear' })
    .first()
    .click();
  await page.keyboard.press('n');
  await expect(progress(page)).toContainText('22 watched');
  // The write has settled on the server before we leave.
  await writes.settled({ atLeast: 1 });
  const fetches = watchRequests(page);

  await page.getByRole('link', { name: 'tvseri.es home' }).first().click();
  await page.waitForURL((url) => url.pathname === '/');
  await page.goBack();
  await page.waitForURL((url) => url.pathname === SHOW);

  await expect(progress(page)).toContainText('22 watched');
  // And it stays: the effects the preserved page re-runs come after paint,
  // and what they read has answered.
  await fetches.settled();
  await expect(progress(page)).toContainText('22 watched');
  expect(errors).toEqual([]);
});
