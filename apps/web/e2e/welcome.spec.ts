import { instant } from './helpers/instant';
import { signInAs } from './helpers/session';
import { expect, test } from './helpers/test';

test.describe('welcome (/welcome)', () => {
  test('is instant on an initial page load', async ({
    baseURL,
    context,
    page,
  }) => {
    await signInAs(context, 'nina');
    await instant(
      page,
      async () => {
        await page.goto('/welcome');
        await expect(page.getByTestId('route-welcome')).toBeVisible();
        await expect(page.getByLabel('Loading')).toBeVisible();
      },
      { baseURL },
    );
    await expect(
      page.getByRole('heading', { level: 1, name: 'Welcome' }),
    ).toBeVisible();
  });

  test('steps through Services, Watching, Watched, Username and History, and returns via Finish setting up', async ({
    context,
    page,
  }) => {
    await signInAs(context, 'nina');
    await page.goto('/welcome');

    await expect(
      page.getByRole('heading', { level: 1, name: 'Welcome' }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Start' }).click();

    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Which services do you use?',
      }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Skip this step' }).click();

    await expect(
      page.getByRole('heading', { level: 1, name: 'What are you watching?' }),
    ).toBeVisible();
    // A suggestion marks through the series' own seasons: the tile then
    // carries its state
    const tile = page.locator('[data-welcome-tile] button').first();
    const title = (await tile.getAttribute('aria-label')) ?? '';
    await tile.click();
    await page.getByRole('button', { name: 'Just started' }).click();
    await expect(tile).toHaveAccessibleName(
      new RegExp(`^${title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}, .+`),
    );
    await page
      .getByRole('button', { name: /^(Continue|Skip this step)/ })
      .click();

    await expect(
      page.getByRole('heading', { level: 1, name: 'What have you watched?' }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Skip this step' }).click();

    await expect(
      page.getByRole('heading', { level: 1, name: 'Pick a username' }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    await expect(
      page.getByRole('heading', { level: 1, name: 'Bring in the rest' }),
    ).toBeVisible();
    // Nothing linked: the foot leaves as things stand, so Home still
    // offers Finish setting up (its card's × would close setup for good)
    await page.getByRole('button', { name: 'Skip to Home' }).click();

    await page.waitForURL((url) => url.pathname === '/');
    await expect(page.locator('[data-slot="setup"]')).toBeVisible();
    await page.locator('[data-slot="setup"]').getByRole('link').click();
    await page.waitForURL(
      (url) => url.pathname === '/welcome' && url.searchParams.has('step'),
    );
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Which services do you use?',
      }),
    ).toBeVisible();
  });
});
