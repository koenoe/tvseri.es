import {
  SESSION_COOKIE_NAME,
  USER_DISPLAY_COOKIE_NAME,
} from '../src/auth/cookies';
import { signInAs } from './helpers/session';
import {
  answerTmdbImages,
  type BrowserContext,
  expect,
  type Page,
  test,
} from './helpers/test';

/**
 * Delete account with the account signed in on two browsers. The
 * one that deletes keeps "Account deleted" until the person leaves; the
 * other, whose token the issuer still refreshes, ends signed out cleanly:
 * the header says Sign in, the proxy drops the session, and Sign in starts
 * a real sign-in instead of looping back. The stub refuses a deleted
 * viewer's token with the API's `AccountGone` 401 on every route.
 */

const SIGN_IN_TITLE = 'Sign in to open your settings.';

const cookie = async (context: BrowserContext, name: string) =>
  (await context.cookies()).find((entry) => entry.name === name)?.value;

const headerSignIn = (page: Page) =>
  page.getByRole('banner').getByRole('link', { name: 'Sign in' }).first();

test('a deleted account ends cleanly on its other browsers', async ({
  baseURL,
  browser,
}) => {
  // A cold-start allowance: first in file order, its six loads in two
  // browsers meet `next start` cold beside the other first tests (the first
  // load took 24 s on a loaded machine). Its checks wait for states.
  test.slow();
  // Both contexts sign in within this test: one copy of the stub's state
  const here = await browser.newContext({ baseURL });
  const elsewhere = await browser.newContext({ baseURL });
  await answerTmdbImages(here);
  await answerTmdbImages(elsewhere);
  await signInAs(here, 'rae');
  await signInAs(elsewhere, 'rae');

  const other = await elsewhere.newPage();
  await other.goto('/settings/profile');
  await expect(
    other.getByRole('heading', { level: 2, name: 'Profile' }),
  ).toBeVisible();

  const page = await here.newPage();
  await page.goto('/settings/data');
  await page.getByRole('button', { name: 'Delete account' }).click();
  await page.getByLabel('Type rae to confirm').fill('rae');
  await page.getByRole('button', { name: 'Delete my account' }).click();
  const notice = page
    .getByRole('status')
    .filter({ hasText: 'Account deleted' });
  await expect(notice).toBeVisible();
  // The 401 page must not replace it once the header re-renders signed
  // out: wait for that render, then the notice must still be there
  await expect(headerSignIn(page)).toBeVisible();
  await expect(notice).toBeVisible();
  // The kicker, not a headline: the 401's words change with the page
  await expect(page.getByText('Sign in needed')).toHaveCount(0);
  expect(await cookie(here, SESSION_COOKIE_NAME)).toBeUndefined();

  // The other browser still holds a token the issuer accepts
  await other.goto('/settings/profile');
  await expect(
    other.getByRole('heading', { level: 1, name: SIGN_IN_TITLE }),
  ).toBeVisible();
  await expect(headerSignIn(other)).toBeVisible();
  await expect
    .poll(() => cookie(elsewhere, USER_DISPLAY_COOKIE_NAME))
    .toBeUndefined();
  expect(
    await other.evaluate(() =>
      window.localStorage.getItem('tvseries:library-hint'),
    ),
  ).toBeNull();

  // The next request: the proxy asks /me and ends the session
  await other.goto('/');
  expect(await cookie(elsewhere, SESSION_COOKIE_NAME)).toBeUndefined();
  expect(await cookie(elsewhere, USER_DISPLAY_COOKIE_NAME)).toBeUndefined();

  // Sign in starts a real sign-in at the auth server, not a loop back
  await other.goto('/settings/profile');
  await other.route(
    (url) => url.pathname === '/authorize',
    (route) => route.fulfill({ body: 'auth server', status: 200 }),
  );
  const authorize = other.waitForRequest(
    (request) => new URL(request.url()).pathname === '/authorize',
  );
  await headerSignIn(other).click();
  await authorize;

  await here.close();
  await elsewhere.close();
});
