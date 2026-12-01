import { expect, test } from '@playwright/test';

import { VIEWPORTS } from './helpers/placeholders';
import { setCircleHint, setLibraryHint, signInAs } from './helpers/session';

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
  await expect(circle).toContainText('loves it');
  await expect(circle).toContainText('is watching it');

  await circle.getByRole('button', { name: '+2 in your circle' }).click();
  const sheet = page.getByRole('dialog', { name: 'Your circle · The Bear' });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole('heading', { level: 3 })).toHaveText([
    'Loves it',
    'Watching',
    'Finished',
    'Wants to watch',
  ]);
  await expect(sheet.getByRole('listitem')).toHaveCount(4);

  await sheet.getByRole('link', { exact: true, name: 'bea' }).click();
  await expect(page).toHaveURL(/\/u\/bea$/);
});

/**
 * Long usernames give way, never the opener (the stub's heavy profile: 20
 * people with 33-character names; its Seen-before card holds the row)
 */
for (const size of ['phone', 'desktop'] as const) {
  test(`long names end in an ellipsis and "+N in your circle" stays whole (${size})`, async ({
    context,
    page,
  }) => {
    await page.setViewportSize(VIEWPORTS[size]);
    await signInAs(context, 'marathonwatcher-2026');
    await setCircleHint(context, 'marathonwatcher-2026', [136315]);
    await page.goto('/136315/the-bear');

    const circle = page.getByRole('group', { name: 'Your circle' });
    const opener = circle.getByRole('button', { name: /in your circle$/ });
    await expect(opener).toBeVisible();
    // both widths' counts are in its markup, one shown
    await expect(opener).toHaveText(/\+\d+ in your circle$/);
    const fits = await opener.evaluate((button) => {
      const row = button.closest('[role="group"]');
      return (
        button.scrollWidth <= button.clientWidth &&
        row !== null &&
        button.getBoundingClientRect().right <=
          row.getBoundingClientRect().right + 0.5
      );
    });
    expect(fits).toBe(true);
  });
}
