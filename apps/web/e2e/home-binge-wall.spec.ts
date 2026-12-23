import { expect, test } from './helpers/test';

/**
 * What to binge in a real browser: the zoom is CSS and the opened picture
 * moves with Web Animations, neither of which jsdom has. Its rules, keys and
 * focus are unit-tested (`_home/binge-wall/`).
 */
test('What to binge: a drag to this month, a picture opened and closed, through to its series and Back', async ({
  page,
}) => {
  await page.goto('/');
  const wall = page.locator('[data-slot="binge-wall"]');
  await wall.scrollIntoViewIfNeeded();
  const heading = wall.getByRole('heading', { level: 2 });
  await expect(heading).toHaveText('What to binge this weekend');

  const slider = wall.getByRole('slider', { name: 'How long' });
  const box = await slider.boundingBox();
  expect(box).not.toBeNull();
  const { height = 0, width = 0, x = 0, y = 0 } = box ?? {};
  await page.mouse.move(x + width / 3, y + height / 3);
  await page.mouse.down();
  await page.mouse.move(x + width * 0.62, y + height / 3, { steps: 8 });
  await page.mouse.up();
  await expect(heading).toHaveText('What to binge this month');

  // the month's wall fills the section, so its pictures take the press
  const picture = wall.locator('ul:not([inert]) button').first();
  await picture.click();
  const close = wall.getByRole('button', { name: 'Close' });
  await expect(close).toBeFocused();
  await close.click();
  await expect(close).toHaveCount(0);
  await expect(picture).toBeFocused();

  await picture.click();
  const link = wall.getByRole('link', { name: /^Open / });
  const href = await link.getAttribute('href');
  const moving = () =>
    wall
      .getByRole('group')
      .evaluate((card) => card.getAnimations({ subtree: true }).length);
  await expect.poll(moving).toBe(0);
  // anywhere on the picture, away from the panel
  await link.click({ position: { x: 40, y: 40 } });
  await expect(page).toHaveURL(new RegExp(`${href}$`));

  // it stands as it was left: not opening again
  await page.goBack();
  await expect(close).toBeVisible();
  expect(await moving()).toBe(0);
});
