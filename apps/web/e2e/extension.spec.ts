import { expectHydrated } from './helpers';
import { instant } from './helpers/instant';
import { afterRelease } from './helpers/instantRelease';
import { findOverflow, formatProblems } from './helpers/overflow';
import { expectParity, parityTable } from './helpers/parity';
import { prefetched } from './helpers/prefetched';
import { signInAs } from './helpers/session';
import { measureParity } from './helpers/shellParity';
import { expect, type Page, test } from './helpers/test';

// Only the call-to-action streams (user agent, then the extension's ping).
// Headless Chromium has no extension, so the page reads "Not installed".

const HEADLINE = 'Sync your streaming history';

const expectShell = async (page: Page) => {
  await expect(
    page.getByRole('heading', { level: 1, name: HEADLINE }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 2, name: 'Install it' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 3, name: 'Click “Add extension”' }),
  ).toBeVisible();
};

const howItWorks = (page: Page) =>
  page.getByRole('dialog', { name: 'How it works' });

test.describe('/extension', () => {
  test('is instant on an initial page load', async ({ page, baseURL }) => {
    await instant(
      page,
      async () => {
        await page.goto('/extension');
        await expectShell(page);
      },
      { baseURL },
    );
    await expect(page).toHaveTitle('Chrome Extension · tvseri.es', {
      timeout: afterRelease(),
    });
    await expect(page.getByText('Not installed in this browser')).toBeVisible({
      timeout: afterRelease(),
    });
  });

  test('How it works follows the hash both ways, and a deep link’s close lands focus on its button', async ({
    page,
  }) => {
    await page.goto('/extension');
    await page.getByRole('button', { name: 'How it works' }).click();
    await expect(howItWorks(page)).toBeVisible();
    expect(new URL(page.url()).hash).toBe('#how-it-works');
    await page.keyboard.press('Escape');
    await expect(howItWorks(page)).toBeHidden();
    expect(new URL(page.url()).hash).toBe('');

    await page.goto('/extension#how-it-works');
    await expect(howItWorks(page)).toBeVisible();
    await expect(
      howItWorks(page).getByRole('img', { name: /How a sign-in moves/ }),
    ).toBeVisible();
    const entries = await page.evaluate(() => history.length);

    await howItWorks(page).getByRole('button', { name: 'Close' }).click();
    await expect(howItWorks(page)).toBeHidden();
    expect(new URL(page.url()).hash).toBe('');
    expect(await page.evaluate(() => history.length)).toBe(entries);
    // nothing opened it: focus once dropped to the page here
    await expect(
      page.getByRole('button', { name: 'How it works' }),
    ).toBeFocused();
  });
});

test.describe('/extension on a phone', () => {
  // the server reads the user agent: a phone can't run the extension
  test.use({
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  });

  test('Copy link takes the skeleton’s place without moving the page', async ({
    baseURL,
    page,
  }) => {
    await page.setViewportSize({ height: 844, width: 390 });
    const parity = await measureParity(page, {
      baseURL,
      goto: () => page.goto('/extension'),
      ready: () =>
        expect(
          page.getByRole('heading', { level: 1, name: HEADLINE }),
        ).toBeVisible(),
    });
    console.log(parityTable(parity, '/extension phone'));
    expectParity(parity);
    await expect(page.getByRole('button', { name: 'Copy link' })).toBeVisible();
  });

  // The store step's drawing (name and Add to Chrome in one row) is the
  // widest line; at 320 the chrome://extensions chip and the pictures once
  // ran past the screen
  test('holds its text at 320px', async ({ page }) => {
    await page.setViewportSize({ height: 844, width: 320 });
    await page.goto('/extension');
    await expect(page.getByRole('button', { name: 'Copy link' })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const problems = await findOverflow(page);
    expect(problems, formatProblems(problems)).toEqual([]);
  });
});

// Once anything is connected (rae: Plex), How it works is a row at the
// wallet's end that opens the drawing in place, on Settings
test('How it works opens the drawing in place under the wallet', async ({
  context,
  page,
}) => {
  await signInAs(context, 'rae');
  await page.goto('/settings/connected-apps');
  const row = page.getByRole('button', { exact: true, name: 'How it works' });
  await expect(row).toHaveAttribute('aria-expanded', 'false');
  await expectHydrated(row);
  await row.click();
  await expect(row).toHaveAttribute('aria-expanded', 'true');
  const panelId = await row.getAttribute('aria-controls');
  await expect(
    page
      .locator(`[id="${panelId}"]`)
      .getByRole('img', { name: /How a sign-in moves/ }),
  ).toBeVisible();
  expect(new URL(page.url()).pathname).toBe('/settings/connected-apps');
  await row.click();
  await expect(row).toHaveAttribute('aria-expanded', 'false');
});

test.describe('/extension from Connected apps', () => {
  test.beforeEach(async ({ context }) => {
    // nina has no service connected
    await signInAs(context, 'nina');
  });

  test('the extension’s status line is an instant way to /extension', async ({
    page,
  }) => {
    // Listen before the visit: under load the prefetch can land before
    // goto resolves
    const extensionShell = prefetched(page, (path) => path === '/extension');
    await page.goto('/settings/connected-apps');
    const link = page.getByRole('link', { name: 'Chrome extension' });
    await expect(link).toBeVisible();
    await extensionShell;
    await instant(page, async () => {
      await link.click();
      await page.waitForURL((url) => url.pathname === '/extension');
      await expectShell(page);
    });
  });
});
