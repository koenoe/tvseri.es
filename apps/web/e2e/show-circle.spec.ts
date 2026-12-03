import { VIEWPORTS } from './helpers/placeholders';
import { setCircleHint, setLibraryHint, signInAs } from './helpers/session';
import { expect, test } from './helpers/test';

/**
 * Your circle on the show page (the stub's circle: `fixtures/show-circle.ts`):
 * the people you follow and what they do with the show, closest taste match
 * first; "+N in your circle" opens everyone, grouped by what they do, each
 * row their profile. Its parity is `placeholders-show.spec.ts`'s.
 */

test('Your circle: the line names the closest matches, "+2" opens everyone, a row opens their profile', async ({
  context,
  page,
}) => {
  await page.setViewportSize(VIEWPORTS.desktop);
  await signInAs(context, 'alex');
  await setLibraryHint(context, 'alex', [136315]);
  await setCircleHint(context, 'alex', [136315]);
  await page.goto('/136315/the-bear');

  const circle = page.getByRole('group', { name: 'Your circle' });
  await expect(circle).toBeVisible();
  await expect(circle.getByRole('link', { name: 'juno' })).toBeVisible();
  await expect(circle.getByRole('link', { name: 'tamsin' })).toBeVisible();
  await expect(circle).toContainText('likes it');
  await expect(circle).toContainText('is watching it');

  await circle.getByRole('button', { name: '+2 in your circle' }).click();
  const sheet = page.getByRole('dialog', { name: 'Your circle · The Bear' });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole('heading', { level: 3 })).toHaveText([
    'Likes it',
    'Watching',
    'Finished',
    'Wants to watch',
  ]);
  await expect(sheet.getByRole('listitem')).toHaveCount(4);

  await sheet.getByRole('link', { exact: true, name: 'bea' }).click();
  await expect(page).toHaveURL(/\/u\/bea$/);
});

/**
 * Before you start, a friend's stop is the line's news: "oskar stopped after
 * S1", read out with the season spelt
 */
test('Your circle names a stop with its season', async ({ context, page }) => {
  await page.setViewportSize(VIEWPORTS.desktop);
  await signInAs(context, 'alex');
  await setCircleHint(context, 'alex', [900004]);
  await page.goto('/900004/harbour-lights');

  const circle = page.getByRole('group', { name: 'Your circle' });
  await expect(circle.getByRole('link', { name: 'oskar' })).toBeVisible();
  await expect(circle.getByText('stopped after S1')).toBeVisible();
  await expect(circle.getByText('stopped after season 1')).toBeAttached();
});

/**
 * Long usernames give way, never the opener (the stub's heavy profile: 20
 * people with 33-character names), in both places at both widths: the
 * card (its library known, the show not started: the Seen-before card
 * holds the row) and the line (no library hint yet: the prompt's state is
 * unknown, so no card). A name that can't fit ends in an ellipsis; on the
 * desktop line both fit whole.
 */
for (const place of ['card', 'line'] as const) {
  for (const size of ['phone', 'desktop'] as const) {
    test(`long names give way, "+N in your circle" stays whole (${place}, ${size})`, async ({
      context,
      page,
    }) => {
      await page.setViewportSize(VIEWPORTS[size]);
      await signInAs(context, 'marathonwatcher-2026');
      await setCircleHint(context, 'marathonwatcher-2026', [136315]);
      if (place === 'card') {
        await setLibraryHint(context, 'marathonwatcher-2026', []);
      }
      await page.goto('/136315/the-bear');

      const circle = page.getByRole('group', { name: 'Your circle' });
      await expect(circle).toBeVisible();
      const inCard = await circle.evaluate(
        (row) => row.closest('[data-prompt]') !== null,
      );
      expect(inCard).toBe(place === 'card');

      const opener = circle.getByRole('button');
      await expect(opener).toHaveAccessibleName(/^\+\d+ in your circle$/);
      // its words inside it, and it inside the row (its hit area's reach
      // is outside its box on purpose, so not its scroll width)
      const openerWhole = await opener.evaluate((button) => {
        const words = button.firstElementChild?.getBoundingClientRect();
        const box = button.getBoundingClientRect();
        const row = button.closest('[role="group"]')?.getBoundingClientRect();
        return (
          words !== undefined &&
          row !== undefined &&
          words.right <= box.right + 0.5 &&
          box.right <= row.right + 0.5
        );
      });
      expect(openerWhole).toBe(true);

      const name = circle.getByRole('link').first().locator('span');
      const cut = await name.evaluate(
        (text) => text.scrollWidth > text.clientWidth,
      );
      expect(cut).toBe(!(place === 'line' && size === 'desktop'));
    });
  }
}
