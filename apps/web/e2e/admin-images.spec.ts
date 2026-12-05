import { watchRequests } from './helpers/network';
import { signInAs } from './helpers/session';
import { expect, type Page, test } from './helpers/test';

/**
 * The admin image tray: only the admin gets it, and a save answers at once and
 * persists for everyone (a failed save: `tray/Tray.test.tsx`).
 */

const SHOW = '/136315/the-bear';
const stubApi = `http://localhost:${Number(process.env.STUB_API_PORT ?? Number(process.env.E2E_PORT ?? 3100) + 1000)}`;

const tray = (page: Page) =>
  page.getByRole('dialog', { name: 'Hero images for The Bear' });

const isTrayRequest = (
  method: string,
  url: string,
  headers: Record<string, string>,
) =>
  new URL(url).pathname.startsWith('/api/admin/') ||
  (method === 'POST' && 'next-action' in headers);

const countTrayRequests = (page: Page) => {
  const counter = { requests: 0 };
  page.on('request', (request) => {
    if (isTrayRequest(request.method(), request.url(), request.headers())) {
      counter.requests += 1;
    }
  });
  return counter;
};

/**
 * The page has hydrated (the header's username slot is drawn) and gone
 * idle after it: the moment the admin island preloads the choices and the
 * tray (`whenIdle`, an idle callback asked for at hydration, so before this
 * one); then every fetch the page sent (`fetches`, watched from before the
 * load) has answered, so any request the island would send was counted.
 */
async function settled(page: Page, fetches: ReturnType<typeof watchRequests>) {
  await expect(page.locator('header [data-viewer-pending]')).toHaveCount(0);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestIdleCallback(() => resolve(), { timeout: 4000 });
      }),
  );
  await fetches.settled();
}

// The picks are shared state (a save is "for everyone"), so these tests run
// in order, alone (the `admin` project runs after every other spec), and start
// from the seeds.
test.describe.configure({ mode: 'serial' });

test.beforeEach(async () => {
  await fetch(`${stubApi}/__stub/reset`, {
    headers: { 'x-api-key': 'stub' },
    method: 'POST',
  });
});

test('a regular viewer never gets the tray or its requests', async ({
  context,
  page,
}) => {
  await signInAs(context, 'alex');
  const sent = countTrayRequests(page);
  const fetches = watchRequests(page);
  await page.goto(`${SHOW}?images`);
  await settled(page, fetches);
  await expect(tray(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Hero images/ })).toHaveCount(
    0,
  );
  expect(sent.requests).toBe(0);
});

// The choices were once read on every series page view by an admin: now
// only once the Remote's Admin row shows
test('an admin’s page view reads no image choices until the Remote’s Admin row opens the tray, the only way in', async ({
  context,
  page,
}) => {
  await signInAs(context, 'sam');
  const sent = countTrayRequests(page);
  const fetches = watchRequests(page);
  await page.goto(SHOW);
  await settled(page, fetches);
  expect(sent.requests).toBe(0);
  await page.locator('main').hover();
  await expect(page.getByRole('button', { name: /Hero images/ })).toHaveCount(
    0,
  );
  await page
    .getByRole('button', { name: /^More actions for The Bear/ })
    .first()
    .click();
  const row = page.getByRole('menuitem', { name: /Hero images/ });
  await expect(row).toBeVisible();
  await expect.poll(() => sent.requests).toBeGreaterThan(0);
  await row.click();
  await expect(tray(page)).toBeVisible();
});

test('an admin picks a backdrop and saves it for everyone', async ({
  context,
  page,
}) => {
  await signInAs(context, 'sam');
  await page.goto(`${SHOW}?images`);
  await expect(tray(page)).toBeVisible();
  const second = page.getByRole('radio', { name: /^Backdrop 2 of 24/ });
  await second.click();
  await expect(second).toHaveAttribute('aria-checked', 'true');
  await expect(tray(page).getByText('Unsaved')).toBeVisible();
  // the hero shows the pick before it is saved; its served title is drawn
  // on the server, the pick's by the client (`HeroTitleDraft`)
  const title = page.getByRole('heading', { level: 1 });
  await expect(title.locator('img')).toHaveCount(1);
  await page.getByRole('radio', { name: /^Text title/ }).click();
  await expect(title.locator('img')).toHaveCount(0);
  await expect(title).toHaveText('The Bear');
  await page.getByRole('button', { name: 'Save for everyone' }).click();
  // The save answers once stored (the stub has no CDN purge to wait for, so
  // how fast is the machine's, not a rule: no budget of its own)
  await expect(
    page.getByText('Saved for everyone. Visitors get it on their next visit.'),
  ).toBeVisible();
  await expect(tray(page)).toHaveCount(0);

  await page.goto(`${SHOW}?images`);
  await expect(
    page.getByRole('radio', { name: /^Backdrop 2 of 24, saved/ }),
  ).toHaveAttribute('aria-checked', 'true');
  await expect(tray(page).getByText('Your pick · saved')).toBeVisible();
});
