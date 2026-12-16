import { instant } from './helpers/instant';
import { afterRelease } from './helpers/instantRelease';
import { prefetched } from './helpers/prefetched';
import { signInAs } from './helpers/session';
import { devices, expect, test } from './helpers/test';

/**
 * Settings: per user, so the frame (header, section
 * list, section title) is the static shell and everything of the viewer's
 * streams into holes. Signed out, every settings URL is the 401 page.
 */

test('signed out, every settings URL asks to sign in (not the show page’s 404)', async ({
  page,
}) => {
  for (const [url, title] of [
    ['/settings', 'Sign in to open your settings.'],
    ['/settings/connected-apps', 'Sign in to connect your services.'],
  ] as const) {
    const response = await page.goto(url);
    expect(response?.status(), url).toBe(200);
    await expect(
      page.getByRole('heading', { level: 1, name: title }),
    ).toBeVisible();
  }
});

test.describe('settings signed in (desktop)', () => {
  test.beforeEach(async ({ context }) => {
    await signInAs(context, 'alex');
  });

  // From lg `/settings` is Profile beside the sidebar in the static shell:
  // no redirect, no list frame first
  test('/settings is Profile on desktop from the first paint', async ({
    page,
    baseURL,
  }) => {
    await instant(
      page,
      async () => {
        await page.goto('/settings');
        await expect(page.getByTestId('route-settings-profile')).toBeVisible();
        await expect(
          page.getByRole('heading', { level: 2, name: 'Profile' }),
        ).toBeVisible();
      },
      { baseURL },
    );
    // the viewer's parts streamed in, and the URL never moved
    await expect(page.getByText('@alex · Alex Example')).toBeVisible({
      timeout: afterRelease(),
    });
    expect(new URL(page.url()).pathname).toBe('/settings');
    // One canonical, on the page a visitor loads. Released from instant()'s
    // shell lock, Next renders the page's whole metadata (title, robots,
    // icons, canonical) into <head> again, and on a loaded machine the old
    // set is sometimes never removed: a testing-lock artefact, so the head
    // is read on a plain load
    await page.goto('/settings');
    const canonical = page.locator('link[rel="canonical"]');
    await expect(canonical).toHaveCount(1);
    await expect(canonical).toHaveAttribute('href', /\/settings\/profile$/);
  });

  test('is instant on an initial page load', async ({ page, baseURL }) => {
    await instant(
      page,
      async () => {
        await page.goto('/settings/profile');
        await expect(page.getByTestId('route-settings-profile')).toBeVisible();
        await expect(
          page.getByRole('heading', { level: 2, name: 'Profile' }),
        ).toBeVisible();
        const nav = page.getByRole('navigation', { name: 'Settings' });
        await expect(
          nav.getByRole('link', { name: /Connected apps/ }),
        ).toBeVisible();
      },
      { baseURL },
    );
    // the viewer's parts stream in after the shell
    await expect(page.getByText('@alex · Alex Example')).toBeVisible({
      timeout: afterRelease(),
    });
  });

  for (const [url, title] of [
    ['/settings/passkeys', 'Passkeys'],
    ['/settings/streaming-services', 'Streaming services'],
    ['/settings/import', 'Import'],
    ['/settings/connected-apps', 'Connected apps'],
    ['/settings/data', 'Your data'],
  ] as const) {
    test(`${url} is instant on an initial page load`, async ({
      page,
      baseURL,
    }) => {
      await instant(
        page,
        async () => {
          await page.goto(url);
          await expect(
            page.getByRole('heading', { level: 2, name: title }),
          ).toBeVisible();
        },
        { baseURL },
      );
    });
  }

  test('is instant on a client navigation between sections', async ({
    page,
  }) => {
    const servicesShell = prefetched(
      page,
      (path) => path === '/settings/streaming-services',
    );
    await page.goto('/settings/profile');
    const nav = page.getByRole('navigation', { name: 'Settings' });
    const services = nav.getByRole('link', { name: /Streaming services/ });
    await expect(services).toBeVisible();
    await servicesShell;
    await instant(page, async () => {
      await services.click();
      await page.waitForURL(
        (url) => url.pathname === '/settings/streaming-services',
      );
      await expect(
        page.getByRole('heading', { level: 2, name: 'Streaming services' }),
      ).toBeVisible();
    });
    await expect(services).toHaveAttribute('aria-current', 'page', {
      timeout: afterRelease(),
    });
  });

  // The stub's public lookup never learns a signed-in rename (its state is
  // per session), like a CDN that still holds the new name's 404: the
  // owner's own profile must come from their account
  test('after a rename the new profile works at once and the old one is gone', async ({
    page,
  }) => {
    await page.goto('/settings/profile');
    await page.getByLabel('Username').fill('alex-fox');
    const save = page.getByRole('button', { name: 'Save changes' });
    await expect(save).toHaveAttribute('aria-disabled', 'false');
    await save.click();
    await expect(page.getByRole('button', { name: 'Saved' })).toBeVisible();

    await page.goto('/u/alex-fox');
    await expect(
      page.getByRole('heading', { level: 1, name: /alex-fox$/ }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Edit profile' }),
    ).toBeVisible();

    await page.goto('/u/alex');
    await expect(
      page.getByText(/not found|doesn.t exist|404/i).first(),
    ).toBeVisible();
  });
});

test.describe('settings signed in (phone)', () => {
  const { defaultBrowserType: _browser, ...iPhone } = devices['iPhone 15'];
  test.use(iPhone);

  test.beforeEach(async ({ context }) => {
    await signInAs(context, 'alex');
  });

  test('the section list opens a section under its top bar, and ‹ Settings goes back', async ({
    page,
  }) => {
    await page.goto('/settings');
    const nav = page.getByRole('navigation', { name: 'Settings' });
    await nav.getByRole('link', { name: /Your data/ }).click();
    await page.waitForURL((url) => url.pathname === '/settings/data');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Your data' }),
    ).toBeVisible();
    await expect(nav).toBeHidden();
    await page.getByRole('link', { exact: true, name: 'Settings' }).click();
    await page.waitForURL((url) => url.pathname === '/settings');
    await expect(nav.getByRole('link', { name: /Your data/ })).toBeVisible();
  });
});

/**
 * "watched series" in the header and in Your data are the shows you have
 * watched anything of (finished or in progress; the Library's All series
 * also counts the watchlist and favourites not started), the profile's
 * "finished" is the finished ones only: sam has 31 finished and 2 in
 * progress.
 */
test.describe('settings show counts', () => {
  test.beforeEach(async ({ context }) => {
    await signInAs(context, 'sam');
  });

  test('the header and Your data count every show watched, the preview only the finished', async ({
    page,
  }) => {
    await page.goto('/settings/data');
    await expect(page.getByText('33 watched series').first()).toBeVisible();
    const tile = page.locator('b', { hasText: /^33$/ }).locator('..');
    await expect(
      tile.getByText('watched series', { exact: true }),
    ).toBeVisible();
    await page.goto('/settings/profile');
    await expect(page.getByText(/820 episodes, 31 finished/)).toBeVisible();
  });
});

// Every card starts closed: its whole header row is the toggle's to press.
// A real press (down, then up): a press scale once shrank the reach under
// the pointer mid-press, so the release missed and nothing opened
test('Connected apps: a press anywhere on a card’s header opens and closes it', async ({
  context,
  page,
}) => {
  await signInAs(context, 'nina');
  await page.goto('/settings/connected-apps');
  const toggle = page.getByRole('button', { name: 'Open Prime Video' });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  // A real press on the name, far from the button: the button's reach
  // covers it (Playwright's own click would refuse a covered element)
  const name = await page
    .getByText('Prime Video', { exact: true })
    .first()
    .boundingBox();
  expect(name).toBeTruthy();
  const pressName = () =>
    page.mouse.click(
      (name?.x ?? 0) + (name?.width ?? 0) / 2,
      (name?.y ?? 0) + (name?.height ?? 0) / 2,
    );
  await pressName();
  const hide = page.getByRole('button', { name: 'Hide Prime Video' });
  await expect(hide).toHaveAttribute('aria-expanded', 'true');
  await pressName();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
});

// The Last scrobble card's week (rae's stub week: a 12-episode binge, two
// empty days): a day's bar filters the list under the card, pressed again
// the latest marks come back
test('Plex week: pressing a day filters the list', async ({
  context,
  page,
}) => {
  await page.setViewportSize({ height: 844, width: 390 });
  await signInAs(context, 'rae');
  await page.goto('/settings/connected-apps');
  // Every card starts closed unless a service needs the viewer
  await page.getByRole('button', { name: 'Open Plex' }).click();
  const week = page.getByRole('group', { name: 'Your week on Plex' });
  const days = week.getByRole('button');
  await expect(days).toHaveCount(7);
  await expect(week.getByRole('button', { disabled: true })).toHaveCount(2);
  const latest = page.getByRole('list', { name: 'Latest Plex marks' });
  await expect(latest.getByRole('listitem')).toHaveCount(5);

  const binge = week.getByRole('button', { name: /: 12 episodes$/ });
  await binge.click();
  await expect(binge).toHaveAttribute('aria-pressed', 'true');
  const day = page.getByRole('list', { name: /^Plex marks on / });
  await expect(day.getByRole('listitem')).toHaveCount(12);

  await binge.click();
  await expect(binge).toHaveAttribute('aria-pressed', 'false');
  await expect(latest.getByRole('listitem')).toHaveCount(5);
});
