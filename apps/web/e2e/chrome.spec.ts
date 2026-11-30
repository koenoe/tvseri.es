import { instant } from '@next/playwright';
import { expect, type Page, test } from '@playwright/test';

import { open } from './helpers';

/**
 * The header and footer in the static shell, and the header's modes as a
 * reader scrolls, tabs and navigates.
 */

const header = (page: Page) => page.locator('header[data-header-mode]');

/** Placeholder pages are short: make this one tall, in the test only. */
const makeTall = (page: Page) =>
  page.evaluate(() => {
    const spacer = document.createElement('div');
    spacer.style.height = '4000px';
    document.body.append(spacer);
  });

test('the header and footer of / are in the static shell', async ({
  page,
  baseURL,
}) => {
  await instant(
    page,
    async () => {
      await page.goto('/');
      await expect(page.getByRole('banner')).toBeVisible();
      await expect(
        page.getByRole('link', { name: 'tvseri.es home' }),
      ).toBeVisible();
      await expect(page.getByRole('button', { name: 'Search' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Menu' })).toBeVisible();
      await expect(page.getByRole('contentinfo')).toBeVisible();
      await expect(page.getByRole('link', { name: 'TMDB' })).toBeVisible();
    },
    { baseURL },
  );
});

// The display cookie is cosmetic (CLAUDE.md): it must never shape the server's HTML
test('the server HTML is the same signed in and out', async ({ request }) => {
  const USERNAME = 'margaux';
  const signedOut = await (await request.get('/discover')).text();
  const signedIn = await (
    await request.get('/discover', {
      headers: { cookie: `__tvseries_user=${USERNAME}` },
    })
  ).text();

  expect(signedIn).not.toContain(USERNAME);
  const shell = (html: string) =>
    html.match(/<header[\s\S]*?<\/header>/)?.[0] ?? '';
  expect(shell(signedIn)).toBe(shell(signedOut));
  expect(shell(signedOut)).not.toBe('');
});

test('scrolling down hides the header, focus or scrolling up shows the pill, a navigation resets it', async ({
  page,
}) => {
  await open(page, '/');
  await expect(header(page)).toHaveAttribute('data-header-mode', 'static');

  // The spacer is not React's, so it survives the client navigation below.
  await makeTall(page);
  await page.mouse.move(600, 400);

  await page.mouse.wheel(0, 40);
  await expect(header(page)).toHaveAttribute('data-header-mode', 'static');

  await page.mouse.wheel(0, 800);
  await expect(header(page)).toHaveAttribute('data-header-mode', 'hidden');

  // keyboard focus moving into the hidden header brings it back
  await page.getByRole('link', { name: 'tvseri.es home' }).focus();
  await expect(header(page)).toHaveAttribute('data-header-mode', 'floating');
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());

  await page.mouse.wheel(0, 800);
  await expect(header(page)).toHaveAttribute('data-header-mode', 'hidden');

  await page.mouse.wheel(0, -200);
  await expect(header(page)).toHaveAttribute('data-header-mode', 'floating');
  await expect(header(page)).toHaveCSS('position', 'fixed');
  await expect(
    page.getByRole('link', { name: 'tvseri.es home' }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('link', { name: 'Discover' }).click();
  await page.waitForURL((url) => url.pathname === '/discover');
  await expect(header(page)).toHaveAttribute('data-header-mode', 'static');
});
