import { expectHydrated } from './helpers';
import { instant } from './helpers/instant';
import { afterRelease } from './helpers/instantRelease';
import { prefetched } from './helpers/prefetched';
import { signInAs, stubFault } from './helpers/session';
import { devices, expect, test } from './helpers/test';
import { linkedStatus } from './stub-api/fixtures/settings/connectionStatus';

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

// Plex linked (rae: receiving) is a pass in the wallet. Its whole head is
// the toggle's to press, and the page opens in place under the wallet, the
// URL and the options on it. A real press (down, then up) on the status
// line, far from the name: a press scale once shrank the reach under the
// pointer mid-press, so the release missed and nothing opened
test('Plex: a press anywhere on its pass’s head opens its page in place', async ({
  context,
  page,
}) => {
  await page.setViewportSize({ height: 844, width: 390 });
  await signInAs(context, 'rae');
  await page.goto('/settings/connected-apps');
  const head = page.getByRole('button', { exact: true, name: 'Plex' });
  await expect(head).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByText('Your week on Plex')).toBeVisible();
  await expectHydrated(head);
  // The head's button covers the status line (Playwright's own click would
  // refuse a covered element)
  const line = await head
    .locator('..')
    .getByText(/^Receiving/)
    .boundingBox();
  expect(line).toBeTruthy();
  const pressLine = () =>
    page.mouse.click(
      (line?.x ?? 0) + 8,
      (line?.y ?? 0) + (line?.height ?? 0) / 2,
    );
  await pressLine();
  await expect(head).toHaveAttribute('aria-expanded', 'true');
  const pageId = await head.getAttribute('aria-controls');
  const passPage = page.locator(`[id="${pageId}"]`);
  await expect(passPage).toHaveAttribute('data-open-pass', 'plex');
  await expect(passPage.getByText('Your URL', { exact: true })).toBeVisible();
  await expect(
    passPage.getByRole('group', { name: 'Whose plays count' }),
  ).toBeVisible();
  // Linked, Plex has no row under Media server
  await expect(page.getByText('Needs Plex Pass')).toHaveCount(0);
  await pressLine();
  await expect(head).toHaveAttribute('aria-expanded', 'false');
  await expect(passPage).toBeHidden();
});

/**
 * Layout shift on Connected apps (owner, 17 Dec): once the wallet paints,
 * nothing moves as the rest streams in (the front pass comes as one piece,
 * the passes behind into their ghosts' places); and a reorder slides what's
 * under the wallet on `move` instead of jumping it in a frame.
 */
test('Connected apps: nothing shifts once the wallet paints, nor jumps as it reorders', async ({
  context,
  page,
}) => {
  await page.setViewportSize({ height: 900, width: 1440 });
  await signInAs(context, 'alex');
  // Netflix live; BBC signed out, so in front (a fault), its face shorter
  await stubFault('alex', {
    body: linkedStatus(),
    mode: 'answer',
    path: '/me/connections/netflix',
  });
  await stubFault('alex', {
    body: { ...linkedStatus(), status: 'signed-out' },
    mode: 'answer',
    path: '/me/connections/bbc',
  });
  await page.addInitScript(() => {
    const seen = {
      shifts: [] as Array<{ at: number; moved: string[]; value: number }>,
      wallet: -1,
    };
    // What moved, for the report: its test id, placeholder or slot, or text
    const named = (node: Node | null) => {
      if (!(node instanceof Element)) return 'text';
      const label =
        node.getAttribute('data-testid') ??
        node.getAttribute('data-placeholder') ??
        node.getAttribute('data-slot') ??
        node.textContent?.trim().slice(0, 40);
      return `${node.tagName.toLowerCase()}(${label ?? ''})`;
    };
    Object.assign(window, { __cls: seen });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as Array<
        PerformanceEntry & {
          hadRecentInput: boolean;
          sources?: Array<{ node: Node | null }>;
          value: number;
        }
      >) {
        if (!entry.hadRecentInput) {
          seen.shifts.push({
            at: entry.startTime,
            moved: (entry.sources ?? []).map((source) => named(source.node)),
            value: entry.value,
          });
        }
      }
    }).observe({ buffered: true, type: 'layout-shift' });
    new MutationObserver((_, observer) => {
      if (document.querySelector('[data-wallet]')) {
        seen.wallet = performance.now();
        observer.disconnect();
      }
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto('/settings/connected-apps');
  const netflix = page.getByRole('button', { exact: true, name: 'Netflix' });
  // `goto` waits for the load: the document, every hole in it, has streamed
  await expectHydrated(netflix);
  const late = await page.evaluate(() => {
    const { shifts, wallet } = (
      window as unknown as {
        __cls: {
          shifts: Array<{ at: number; moved: string[]; value: number }>;
          wallet: number;
        };
      }
    ).__cls;
    return shifts.filter((shift) => wallet >= 0 && shift.at >= wallet);
  });
  const after = late.reduce((sum, shift) => sum + shift.value, 0);
  expect(
    after,
    `layout shift after the wallet painted: ${JSON.stringify(late)}`,
  ).toBeLessThan(0.01);

  // Netflix to the front: How it works, under the wallet, slides there
  const below = page.getByRole('button', { name: 'How it works' });
  const tops = page.evaluate(
    (ms) =>
      new Promise<number[]>((resolve) => {
        const row = [...document.querySelectorAll('button')].find((button) =>
          button.textContent?.includes('How it works'),
        );
        const out: number[] = [];
        const start = performance.now();
        const frame = () => {
          out.push(row?.getBoundingClientRect().top ?? 0);
          if (performance.now() - start < ms) {
            requestAnimationFrame(frame);
          } else {
            resolve(out);
          }
        };
        requestAnimationFrame(frame);
      }),
    700,
  );
  await netflix.click();
  const drawn = await tops;
  await expect(below).toBeVisible();
  const travel = Math.abs((drawn.at(-1) ?? 0) - (drawn[0] ?? 0));
  expect(travel, 'the fronts differ in height').toBeGreaterThan(8);
  const steps = drawn
    .slice(1)
    .map((top, index) => Math.abs(top - (drawn[index] ?? top)));
  expect(Math.max(...steps), 'no frame jumps the whole way').toBeLessThan(
    travel * 0.6,
  );
});
