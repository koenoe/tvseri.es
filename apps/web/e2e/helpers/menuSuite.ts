import {
  expect,
  type Page,
  type PlaywrightTestArgs,
  type PlaywrightTestOptions,
  type PlaywrightWorkerArgs,
  type PlaywrightWorkerOptions,
  type TestInfo,
  test,
} from '@playwright/test';

import { open } from '../helpers';
import { watchRequests } from './network';
import { signInAs } from './session';

/** Tab from Home through the signed-in menu, the header, and round to Home */
const KEYBOARD_ORDER = [
  'Discover',
  'Overview',
  'Library',
  'History',
  'Stats',
  'Settings',
  'Sign out',
  'tvseri.es home',
  'alex',
  'Search',
  'Close menu',
  'Home',
];

/**
 * The phone menu and the sticky header. Run by `menu.spec.ts` (Chromium)
 * and `menu.webkit.spec.ts` (WebKit's focus handling). What the menu holds,
 * its inert page and its outside click are unit-tested (Menu.test.tsx).
 */

const header = (page: Page) => page.locator('header[data-header-mode]');
const toggle = (page: Page) =>
  header(page).getByRole('button', { name: /^(Menu|Close menu)$/ });
const menu = (page: Page) => page.getByRole('dialog', { name: 'Menu' });
const words = (page: Page) =>
  menu(page)
    .getByRole('listitem')
    .evaluateAll((items) => items.map((item) => item.textContent?.trim()));

/** Is this element the one a click at its centre lands on (nothing on top)? */
const isTopmost = (page: Page, name: string) =>
  header(page)
    .getByRole('link', { exact: true, name })
    .evaluate((element) => {
      const box = element.getBoundingClientRect();
      const hit = document.elementFromPoint(
        box.left + box.width / 2,
        box.top + box.height / 2,
      );
      return hit === element || element.contains(hit);
    });

/** Placeholder pages are short: make this one tall, in the test only. */
const makeTall = (page: Page) =>
  page.evaluate(() => {
    const spacer = document.createElement('div');
    spacer.style.height = '4000px';
    document.body.append(spacer);
  });

/** Scroll down past 60px (hidden), then up: the pill. */
const showPill = async (page: Page) => {
  await makeTall(page);
  // window scrolls (a wheel over a page's own scroll area would move that).
  // The header reads the scroll once a frame: a step further down until it
  // has seen one past 60px after its baseline
  await expect(async () => {
    await page.evaluate(() => window.scrollTo(0, window.scrollY + 300));
    await expect(header(page)).toHaveAttribute('data-header-mode', 'hidden', {
      timeout: 500,
    });
  }).toPass();
  await page.evaluate(() => window.scrollTo(0, window.scrollY - 200));
  await expect(header(page)).toHaveAttribute('data-header-mode', 'floating');
};

type TestBody = (
  fixtures: PlaywrightTestArgs &
    PlaywrightTestOptions &
    PlaywrightWorkerArgs &
    PlaywrightWorkerOptions,
  testInfo: TestInfo,
) => Promise<void>;

type MenuCase =
  | 'back'
  | 'escape'
  | 'keyboard'
  | 'open'
  | 'page-chosen'
  | 'signed-in';

/** `cases`: the checks this engine runs */
export function menuSuite(cases: ReadonlyArray<MenuCase>): void {
  const it = (key: MenuCase, title: string, body: TestBody) => {
    if (cases.includes(key)) {
      test(title, body);
    }
  };
  test.describe('the phone menu', () => {
    test.use({ viewport: { height: 844, width: 390 } });

    it(
      'open',
      'signed out: opens from the top bar with home, discover, sign in; sign in in the header stays clickable',
      async ({ page }) => {
        await open(page, '/discover');
        await toggle(page).click();

        await expect(menu(page)).toBeVisible();
        expect(await words(page)).toEqual(['Home', 'Discover', 'Sign in']);
        await expect(menu(page)).toContainText(
          'An email code or Google. No password.',
        );
        // lowercase by CSS: the text stays as it is
        const signIn = header(page).getByRole('link', { name: 'Sign in' });
        await expect(signIn).toHaveCSS('text-transform', 'lowercase');
        await expect(
          menu(page).getByRole('link', { name: 'Discover' }),
        ).toHaveCSS('text-transform', 'lowercase');
        await expect(menu(page).getByText('Watch')).toHaveCSS(
          'text-transform',
          'uppercase',
        );
        // the header sits above the menu: Sign in is what a click hits
        expect(await isTopmost(page, 'Sign in')).toBe(true);
        await signIn.hover();
        await expect(signIn).toHaveAttribute(
          'href',
          '/api/auth/login?returnTo=%2Fdiscover',
        );
        // the page under it is inert, never the header
        await expect(page.locator('footer[data-site-footer]')).toHaveJSProperty(
          'inert',
          true,
        );
        await expect(header(page)).toHaveJSProperty('inert', false);
      },
    );

    it(
      'escape',
      'Escape closes and returns focus to the toggle; the page scroll is locked while open',
      async ({ page }) => {
        await open(page, '/discover');
        await toggle(page).click();
        await expect(menu(page)).toBeVisible();
        await expect(page.locator('html')).toHaveCSS('overflow', 'hidden');

        await page.keyboard.press('Escape');
        await expect(menu(page)).toBeHidden();
        await expect(toggle(page)).toBeFocused();
        await expect(page.locator('html')).not.toHaveCSS('overflow', 'hidden');
      },
    );

    it(
      'back',
      'Back closes it and stays on the page, as on every side panel',
      async ({ page }) => {
        // Back left the page under the open menu (aacb649e6, QA-2 B1)
        await page.goto('/privacy');
        await open(page, '/discover');
        await toggle(page).click();
        await expect(menu(page)).toBeVisible();
        await page.goBack();
        await expect(menu(page)).toBeHidden();
        await expect(page).toHaveURL(/\/discover$/);
        // Escape leaves no entry behind: the next Back leaves the page
        await toggle(page).click();
        await expect(menu(page)).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(menu(page)).toBeHidden();
        await page.goBack();
        await expect(page).toHaveURL(/\/privacy$/);
      },
    );

    it(
      'page-chosen',
      'a page chosen in the menu takes the menu’s place in the history',
      async ({ page }) => {
        await page.goto('/privacy');
        await open(page, '/discover');
        await toggle(page).click();
        await menu(page)
          .getByRole('link', { exact: true, name: 'Home' })
          .click();
        await expect(page).toHaveURL(/\/$/);
        await expect(menu(page)).toBeHidden();
        const fetches = watchRequests(page);
        await page.goBack();
        await expect(page).toHaveURL(/\/discover$/);
        // WebKit cancels a traversal started while the router still restores
        // the last one ("Navigation canceled by policy check"; two Backs no
        // person presses this close). Back again only then: pressing Back
        // while a traversal is on its way goes past /privacy to the tab's
        // blank page and stays there.
        await expect(page.getByTestId('route-discover')).toBeVisible();
        // and what the router asked for to restore it has answered
        await fetches.settled();
        await expect(async () => {
          await page.goBack().catch((error: unknown) => {
            if (!/canceled/i.test(String(error))) {
              throw error;
            }
            throw new Error('Back was cancelled: press it again');
          });
        }).toPass({ timeout: 10_000 });
        await expect(page).toHaveURL(/\/privacy$/);
      },
    );

    it(
      'signed-in',
      'signed in: opens from the pill; the groups, the current page, and the username stays a clickable link',
      async ({ context, page }) => {
        await signInAs(context, 'alex');
        await open(page, '/u/alex/history');
        await showPill(page);
        await toggle(page).click();
        await expect(menu(page)).toBeVisible();
        // the phone bar settles from the pill into the bar over the glass
        await expect(header(page)).toHaveAttribute('data-header-mode', 'menu');

        expect(await words(page)).toEqual([
          'Home',
          'Discover',
          'Overview',
          'Library',
          'History',
          'Stats',
          'Settings',
          'Sign out',
        ]);
        await expect(menu(page)).toContainText('You · @alex');
        await expect(menu(page).locator('[aria-current="page"]')).toHaveText(
          'History',
        );
        await expect(menu(page).getByText('Dashboard')).toHaveCount(0);

        const username = header(page).getByRole('link', { name: 'alex' });
        await expect(username).toHaveCSS('text-transform', 'lowercase');
        expect(await isTopmost(page, 'alex')).toBe(true);
        await username.click();
        await page.waitForURL((url) => url.pathname === '/u/alex');
        await expect(menu(page)).toBeHidden();
      },
    );

    it(
      'keyboard',
      'opened from the keyboard: focus on the first word, then cycles through the menu and the header',
      async ({ browserName, context, page }) => {
        // Safari tabs through links only with Option (its default setting)
        const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
        await signInAs(context, 'alex');
        await open(page, '/discover');
        await toggle(page).focus();
        await page.keyboard.press('Enter');
        const home = menu(page).getByRole('link', { name: 'Home' });
        await expect(home).toBeFocused();

        const order: string[] = [];
        for (let i = 0; i < KEYBOARD_ORDER.length; i += 1) {
          await page.keyboard.press(tab);
          order.push(
            await page.evaluate(
              () =>
                document.activeElement?.getAttribute('aria-label') ??
                document.activeElement?.textContent?.trim() ??
                '',
            ),
          );
        }
        expect(order).toEqual(KEYBOARD_ORDER);
      },
    );
  });
}
