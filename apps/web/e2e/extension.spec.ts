import { expectHydrated } from './helpers';
import { instant } from './helpers/instant';
import { afterRelease } from './helpers/instantRelease';
import { findOverflow, formatProblems } from './helpers/overflow';
import { expectParity, parityTable } from './helpers/parity';
import { prefetched } from './helpers/prefetched';
import { signInAs } from './helpers/session';
import { setupAt } from './helpers/setupSteps';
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

/**
 * The extension installed in this browser, signed out of the service: a
 * Connect's code comes back with why, on the connect step with How it works
 */
const withSignedOutExtension = async (page: Page) => {
  await page.addInitScript(() => {
    const sendMessage = (
      _id: string,
      message: { type: string },
      reply: (answer: unknown) => void,
    ) =>
      reply(
        message.type === 'ping'
          ? { installed: true, services: ['netflix'], version: '0.5.6' }
          : { ok: false, reason: 'signed-out' },
      );
    const host = window as unknown as { chrome?: Record<string, unknown> };
    host.chrome = { ...host.chrome, runtime: { sendMessage } };
  });
  const revoked: string[] = [];
  await page.route('**/api/connections/link-code', async (route) => {
    const method = route.request().method();
    if (method === 'DELETE') {
      revoked.push(method);
      await route.fulfill({ status: 204 });
      return;
    }
    await route.fulfill({
      json: { code: '4829', expiresAt: Date.now() + 600_000 },
      status: 201,
    });
  });
  return revoked;
};

/** One of the connect step's steps */
const STEP = 'Press Connect and confirm in the extension';

/** Opens How it works over a Netflix connect step, then shuts it: the code stays out */
const expectOverConnectStep = async (page: Page) => {
  const connect = page.getByRole('button', { name: /^Netflix/ });
  await expectHydrated(connect);
  await connect.click();
  const opener = page.getByRole('button', {
    name: 'How it works (the extension)',
  });
  // The last step once touched the buttons under it
  const steps = page.getByRole('list').filter({ hasText: STEP });
  await expect
    .poll(() =>
      steps.evaluate(
        (list) =>
          (list.nextElementSibling?.getBoundingClientRect().top ?? 0) -
          list.getBoundingClientRect().bottom,
      ),
    )
    .toBeCloseTo(16, 0);
  await opener.click();
  await expect(
    howItWorks(page).getByRole('img', { name: /How a sign-in moves/ }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(howItWorks(page)).toBeHidden();
  await expect(opener).toBeFocused();
  await expect(page.getByText('Your code: 4 8 2 9')).toBeAttached();
  await expect(page.getByRole('button', { name: 'Cancel' })).toBeVisible();
};

// Once anything is connected (rae: Plex), How it works is a row at the
// wallet's end; a connect step has its own button. Both open the one dialog,
// which each page must mount: without it they only changed the hash
test('How it works opens its dialog from Connected apps’ row and its connect step', async ({
  context,
  page,
}) => {
  const revoked = await withSignedOutExtension(page);
  await signInAs(context, 'rae');
  await page.goto('/settings/connected-apps');
  const row = page.getByRole('button', { exact: true, name: 'How it works' });
  await expectHydrated(row);
  await row.click();
  await expect(
    howItWorks(page).getByRole('img', { name: /How a sign-in moves/ }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(howItWorks(page)).toBeHidden();
  await expect(row).toBeFocused();
  expect(new URL(page.url()).pathname).toBe('/settings/connected-apps');

  await expectOverConnectStep(page);
  expect(revoked).toEqual([]);
});

test('How it works opens over the welcome’s connect step', async ({
  context,
  page,
}) => {
  const revoked = await withSignedOutExtension(page);
  await signInAs(context, 'nina');
  await setupAt('nina', 'history');
  await page.goto('/welcome?step=history');
  await expectOverConnectStep(page);
  expect(new URL(page.url()).search).toBe('?step=history');
  expect(revoked).toEqual([]);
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
