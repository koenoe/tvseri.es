import { signInAs } from './helpers/session';
import { expect, type Locator, type Page, test } from './helpers/test';

/**
 * Stopped (the Remote's Q, `paused: 'stop'`) takes the show out of every
 * in-progress list on the page at once, without a reload, and the toast
 * says where it stopped; its Undo puts it back in place. On the show page Q
 * latches as Watching again, the hero's line says where, and a new watch
 * ends the stop. `kit` is partway through The Bear (Next up S03E05), with
 * Dexter: Resurrection after it.
 */

test.use({ viewport: { height: 900, width: 1440 } });

test.beforeEach(async ({ page }) => {
  await signInAs(page.context(), 'kit');
});

const STOPPED_TOAST = /^Stopped The Bear at S\d{2}E\d{2}$/;

async function stopAndUndo(page: Page, block: Locator, hero: () => Locator) {
  await expect(hero().getByText('S03E05', { exact: true })).toBeVisible();
  await block
    .getByRole('button', { name: /^More actions for The Bear/ })
    .filter({ visible: true })
    .first()
    .click();
  await page.getByRole('menuitem', { name: 'Stopped watching' }).click();

  // at once: The Bear leaves, the next show takes its place
  await expect(block.getByText('S03E05', { exact: true })).toHaveCount(0);
  await expect(
    block.getByRole('button', { name: /^More actions for The Bear/ }),
  ).toHaveCount(0);
  await expect(
    block.getByRole('link', { name: /^Dexter: Resurrection/ }).first(),
  ).toBeVisible();
  await expect(page.getByText(STOPPED_TOAST)).toBeVisible();

  // Undo: back where it was
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(hero().getByText('S03E05', { exact: true })).toBeVisible();
}

test('Q on Home’s Continue watching stops the show at once; Undo restores it', async ({
  page,
}) => {
  await page.goto('/');
  const section = page.locator('[data-slot="continue"]');
  await stopAndUndo(page, section, () => section.locator('article').first());
});

test('Q on the profile’s Up next stops the show at once; Undo restores it', async ({
  page,
}) => {
  await page.goto('/u/kit');
  const block = page.locator('section[aria-labelledby="up-next"]');
  await stopAndUndo(page, block, () => block.locator('article').first());
});

test('the show page: Q latches as Watching again, the line says where, and N ends the stop', async ({
  page,
}) => {
  await page.goto('/136315/the-bear');
  const more = page.getByRole('button', { name: 'More actions for The Bear' });
  await more.click();
  const menu = page.getByRole('menu', { name: /^Actions for/ });
  await expect(menu.getByText('Members see Snoozed and Stopped')).toBeVisible();
  await menu.getByRole('menuitem', { name: 'Stopped watching' }).click();
  // the Remote stays open: Q latched, with where and when
  const latched = menu.getByRole('menuitem', { name: 'Watching again' });
  await expect(latched).toBeVisible();
  await expect(latched).toContainText(
    /Stopped at S\d{2}E\d{2}\s·\s\w{3}\s\d{4}/,
  );
  await expect(page.getByText(STOPPED_TOAST)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(
    page.getByRole('button', { name: /stopped at S\d{2}E\d{2}/ }).first(),
  ).toBeVisible();

  // a new watch ends it: the mark's toast says so, Q unlatches
  await more.click();
  await menu.getByRole('menuitem', { name: /Watched next episode/ }).click();
  await expect(page.getByText(/· Watching again$/)).toBeVisible();
  await more.click();
  await expect(
    menu.getByRole('menuitem', { name: 'Stopped watching' }),
  ).toBeVisible();
});
