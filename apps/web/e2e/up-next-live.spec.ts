import { consoleErrors } from './helpers/consoleErrors';
import { isAction, watchRequests } from './helpers/network';
import { signInAs } from './helpers/session';
import { expect, test } from './helpers/test';

/**
 * "Next up" outside the show page reads through the marking core: the
 * Remote's "Watched next episode" on Home's Continue watching or on the
 * profile moves the tile on at once (no reload), and Undo moves it
 * back. `kit` is partway through The Bear (S02E05 skipped): Next up S03E05
 * "Children", then S03E06 "Napkins".
 */

test.use({ viewport: { height: 900, width: 1440 } });

test.beforeEach(async ({ page }) => {
  await signInAs(page.context(), 'kit');
});

test('Continue watching moves on after the Remote, and back on Undo', async ({
  page,
}) => {
  const errors = consoleErrors(page);
  const writes = watchRequests(page, isAction);
  await page.goto('/');
  const section = page.getByRole('region', { name: 'Continue watching' });
  const tile = section.getByRole('article').first();
  await expect(tile.getByText('S03E05', { exact: true })).toBeVisible();
  await expect(tile.getByText('Children', { exact: true })).toBeVisible();
  // the day the season kit waited for is all out
  await expect(tile.getByText('All 10 out today')).toBeVisible();

  // the card's own text: the open Remote's menu, still closing on a slow
  // run, names the next episode too ("Watched next episode S03E06")
  const onCard = (text: string) =>
    tile
      .getByText(text, { exact: true })
      .locator('xpath=self::*[not(ancestor::*[@role="menuitem"])]');
  const markNext = async () => {
    await tile
      .getByRole('button', { name: 'More actions for The Bear' })
      .click();
    await page.getByRole('menuitem', { name: /Watched next episode/ }).click();
  };

  // At once, before any reload; Undo (while its toast is up) moves it back
  await markNext();
  // The Remote fetches the show's marks when it opens: give a loaded
  // machine time
  await expect(onCard('S03E06')).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(onCard('S03E05')).toBeVisible();
  await expect(onCard('Children')).toBeVisible();

  // Marked again once the writes are in
  await writes.settled({ timeout: 15_000 });
  await markNext();
  await expect(onCard('S03E06')).toBeVisible({ timeout: 15_000 });
  await expect(onCard('Napkins')).toBeVisible();
  await expect(tile.getByText('5 of 10 watched')).toBeVisible();
  // the mark ended the wait: the comeback pill gives way to the last watch
  await expect(tile.getByText('Last watched S03E05 today')).toBeVisible();
  await expect(tile.getByText('All 10 out today')).toHaveCount(0);
  // Continue watching has no eye button: the ⋯ is its one control
  await expect(
    section.getByRole('button', { name: /^Mark The Bear/ }),
  ).toHaveCount(0);
  await expect(section.getByText('Dexter: Resurrection')).toBeVisible();
  await expect(
    section.getByRole('button', {
      name: 'More actions for Dexter: Resurrection',
    }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test('the profile’s Up next moves on after the Remote marks the next episode', async ({
  page,
}) => {
  const errors = consoleErrors(page);
  await page.goto('/u/kit');
  const block = page.getByRole('region', { name: 'Up next' });
  await expect(block.getByText('S03E05', { exact: true })).toBeVisible();

  await block.getByRole('button', { name: /^More actions for/ }).click();
  await page.getByRole('menuitem', { name: /Watched next episode/ }).click();
  // The card itself (the open Remote names the next episode too); its
  // link is named after the episode it opens
  const hero = block.getByRole('article').first();
  // the card's own badge: the Remote's menu, still closing on a slow run,
  // names the episode too ("Watched next episode S03E06"). The Remote
  // fetches the show's marks when it opens: time on a loaded machine
  const badge = hero
    .getByText('S03E06', { exact: true })
    .locator('xpath=self::*[not(ancestor::*[@role="menuitem"])]');
  await expect(badge).toBeVisible({
    timeout: 15_000,
  });
  await expect(hero.getByText('Napkins', { exact: true })).toBeVisible();
  await expect(
    block.getByRole('link', { name: 'The Bear, S03E06 Napkins' }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});
