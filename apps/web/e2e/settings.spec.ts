import { expectHydrated } from './helpers';
import { instant } from './helpers/instant';
import { afterRelease } from './helpers/instantRelease';
import { prefetched } from './helpers/prefetched';
import { releaseHeld, signInAs, stubFault } from './helpers/session';
import { devices, expect, type Locator, type Page, test } from './helpers/test';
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

// Plex linked (rae: receiving) is a pass in the stack. Anywhere on its head
// opens it where it is: a real press (down, then up) on the status line, far
// from the name, as a press scale once shrank the reach under the pointer
// mid-press and the release missed. The address says it's open, so a reload
// keeps it and Back closes it
test('Plex: a press on its pass opens it, and Back, a reload and Esc mean it', async ({
  context,
  page,
}) => {
  await page.setViewportSize({ height: 844, width: 390 });
  await signInAs(context, 'rae');
  await page.goto('/settings/connected-apps');
  const head = page.getByRole('link', { exact: true, name: 'Plex' });
  const url = page.getByText('Your URL', { exact: true });
  const reachable = page.locator('[data-pass-page="plex"]:not([inert])');
  const expectOpen = async (open: boolean) => {
    await expect(head).toHaveAttribute('aria-expanded', `${open}`);
    // Closed, its page stays laid out for the next press: cut away and inert
    if (open) {
      await expect(url).toBeVisible();
    } else {
      await expect(url).not.toBeInViewport();
    }
    await expect(reachable).toHaveCount(open ? 1 : 0);
    await expect(page).toHaveURL(
      open ? /connected-apps\?app=plex$/ : /connected-apps$/,
    );
  };
  await expectHydrated(head);
  await expectOpen(false);
  // The head's link covers the status line (Playwright's own click would
  // refuse a covered element)
  const line = await page
    .locator('[data-wallet-pass="plex"]')
    .getByText(/^Last play/)
    .first()
    .boundingBox();
  expect(line).toBeTruthy();
  await page.mouse.click(
    (line?.x ?? 0) + 8,
    (line?.y ?? 0) + (line?.height ?? 0) / 2,
  );
  await expectOpen(true);
  await expect(
    page.getByRole('group', { name: 'Whose plays count' }),
  ).toBeVisible();
  await page.reload();
  await expectOpen(true);
  await page.goBack();
  await expectOpen(false);
  await page.goForward();
  await expectOpen(true);
  await expect(head).toBeFocused();
  await page.keyboard.press('Escape');
  await expectOpen(false);
  await expect(head).toBeFocused();
});

/**
 * Layout shift on Connected apps (owner, 17 Dec): once the wallet paints,
 * nothing moves as the rest streams in (the last pass comes as one piece,
 * the others into their ghosts' places).
 */
test('Connected apps: nothing shifts once the wallet paints', async ({
  context,
  page,
}) => {
  await page.setViewportSize({ height: 900, width: 1440 });
  await signInAs(context, 'alex');
  // Netflix live; BBC signed out, its face shorter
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
  const netflix = page.getByRole('link', { exact: true, name: 'Netflix' });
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
});

/** Five services linked, in this order: each pass 72 below the one before */
const FIVE = ['netflix', 'prime', 'bbc', 'appletv', 'paramount'] as const;

const linkFive = async () => {
  for (const [index, service] of FIVE.entries()) {
    await stubFault('alex', {
      body: {
        ...linkedStatus(),
        linkedAt: Date.now() - (30 - index) * 86_400_000,
      },
      mode: 'answer',
      path: `/me/connections/${service}`,
    });
  }
};

const boxesOf = (page: Page) =>
  page
    .locator('[data-wallet-pass], [data-wallet-column] [data-wallet-follows]')
    .evaluateAll((nodes) =>
      nodes.map((node) => {
        const { height, top } = node.getBoundingClientRect();
        return [node.getAttribute('data-wallet-pass') ?? '', top, height];
      }),
    );

// With two services the last pass is the stack's height whatever the ghosts
// do; from three on, one out of its place pushes all under it down
for (const width of [390, 1440]) {
  test(`Connected apps at ${width}: the passes still to come show their ghosts, in the places they take; closed from a link, each can be pressed`, async ({
    context,
    page,
  }) => {
    await page.setViewportSize({ height: 900, width });
    await signInAs(context, 'alex');
    await linkFive();
    const held = FIVE.slice(0, -1);
    for (const service of held) {
      await stubFault('alex', {
        held: true,
        mode: 'slow',
        path: `/me/connections/${service}/not-this-show`,
      });
    }
    await page.goto('/settings/connected-apps', { waitUntil: 'commit' });
    for (const service of held) {
      const ghost = page.locator(`[inert] > [data-wallet-pass="${service}"]`);
      await expect(ghost).toBeVisible();
      expect((await ghost.boundingBox())?.height, service).toBeGreaterThan(72);
    }
    // Brought in streams in by itself and, on a phone, pushes what is under it
    await expect(page.locator('[data-slot="brought-in"]')).toBeVisible();
    const ghosts = await boxesOf(page);
    await releaseHeld('alex');
    await expect(page.locator('[inert] > [data-wallet-pass]')).toHaveCount(0);
    expect(await boxesOf(page)).toEqual(ghosts);

    // Opened by a link, it lies over the others on a phone: they come back
    await page.goto('/settings/connected-apps?app=prime');
    const covered = page.locator('[data-wallet-pass][inert]');
    // Plex and the four that aren't open, the ones that streamed in late too
    await expect(covered).toHaveCount(width < 1280 ? FIVE.length : 0);
    for (const service of FIVE) {
      await page.keyboard.press('Escape');
      await expect(page).toHaveURL(/connected-apps$/);
      await expect(covered).toHaveCount(0);
      const toggle = page.locator(`#${service}-toggle`);
      await toggle.focus();
      await expect(toggle).toBeFocused();
      await toggle.press('Enter');
      await expect(page).toHaveURL(new RegExp(`app=${service}$`));
    }
  });
}

/** What was just drawn has been laid out and painted */
const twoFrames = (page: Page) =>
  page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );

// Beside the list the page is the member's to scroll while a pass is open
test('Connected apps: closing the panel leaves the page where it was scrolled', async ({
  context,
  page,
}) => {
  await page.setViewportSize({ height: 700, width: 1440 });
  await signInAs(context, 'alex');
  await linkFive();
  await page.goto('/settings/connected-apps');
  const head = page.getByRole('link', { exact: true, name: 'Netflix' });
  await expectHydrated(head);
  await head.click();
  await expect(page).toHaveURL(/app=netflix$/);
  await page.evaluate(() => window.scrollTo(0, 120));
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/connected-apps$/);
  await twoFrames(page);
  expect(await page.evaluate(() => window.scrollY)).toBe(120);
});

// Brought in runs on far below the passes: under the panel it takes no room
test('Connected apps: an open pass’s page ends with the passes, not with the list it covers', async ({
  context,
  page,
}) => {
  await page.setViewportSize({ height: 900, width: 1440 });
  await signInAs(context, 'alex');
  await linkFive();
  await page.goto('/settings/connected-apps');
  const head = page.getByRole('link', { exact: true, name: 'Netflix' });
  await expectHydrated(head);
  // As long as a member's of years
  await page.addStyleTag({
    content: '[data-wallet-beside] > :last-child { min-height: 4000px }',
  });
  const height = () =>
    page.evaluate(() => document.documentElement.scrollHeight);
  expect(await height()).toBeGreaterThan(4000);
  await page.evaluate(() => window.scrollTo(0, 120));
  await head.click();
  await expect(page.locator('[data-wallet="open"]')).toHaveCount(1);
  expect(await page.evaluate(() => window.scrollY)).toBe(120);
  // The title, a window's height for the panel, the footer
  expect(await height()).toBeLessThan(1700);
});

// Reported twice (Dec 2026): a panel as high as the window hid the foot of a
// long page behind a scroll of its own, and ended a short one in empty ground
for (const app of ['netflix', 'plex']) {
  for (const height of [560, 1400]) {
    test(`Connected apps at 1440×${height}: ${app}'s panel is as high as what's in it`, async ({
      context,
      page,
    }) => {
      await page.setViewportSize({ height, width: 1440 });
      await signInAs(context, 'alex');
      await linkFive();
      await page.goto('/settings/connected-apps');
      const head = page.locator(
        `[data-wallet-pass="${app}"] a[href*="app=${app}"]`,
      );
      await expectHydrated(head);
      // From a page scrolled down it still opens at its top
      await head.evaluate((node) =>
        window.scrollBy(0, node.getBoundingClientRect().top - 100),
      );
      await head.click();
      await expect(page.locator('[data-wallet="open"]')).toBeVisible();
      const pass = page.locator(`[data-pass-page="${app}"] [data-pass-copy]`);
      expect((await pass.boundingBox())?.y).toBeGreaterThanOrEqual(0);
      // Its foot in sight once the page is scrolled to its end
      await page.evaluate(() =>
        window.scrollTo(0, document.documentElement.scrollHeight),
      );
      await twoFrames(page);
      const panel = await page
        .locator(`[data-pass-page="${app}"] [data-pass-inner]`)
        .evaluate((inner) => ({
          air:
            inner.getBoundingClientRect().bottom -
            Math.max(
              ...[...inner.querySelectorAll('section, li, button')].map(
                (part) => part.getBoundingClientRect().bottom,
              ),
            ),
          bottom: inner.getBoundingClientRect().bottom,
          hidden: inner.scrollHeight - inner.clientHeight,
          scrolls: getComputedStyle(inner).overflowY,
        }));
      expect(panel.scrolls).toBe('visible');
      expect(panel.hidden).toBe(0);
      // Its own 32 under the last block, and no more
      expect(panel.air).toBeGreaterThanOrEqual(24);
      expect(panel.air).toBeLessThanOrEqual(56);
      expect(panel.bottom).toBeLessThanOrEqual(height);
    });
  }
}

// Reported four times (Dec 2026): scrolling up shows the header's pill, and
// the panel moved down for it from wherever it was, 64 under the passes
test('Connected apps: the panel starts level with the passes, and lower only as far as the header reaches', async ({
  context,
  page,
}) => {
  await page.setViewportSize({ height: 1484, width: 1920 });
  await signInAs(context, 'alex');
  await linkFive();
  await page.goto('/settings/connected-apps');
  const head = page.getByRole('link', { exact: true, name: 'Netflix' });
  await expectHydrated(head);
  // From a page scrolled down, where it opens lower in the column
  await head.evaluate((node) =>
    window.scrollBy(0, node.getBoundingClientRect().top - 10),
  );
  await head.click();
  const passes = page.locator('[data-wallet-column]');
  const inner = page.locator('[data-pass-page="netflix"] [data-pass-inner]');
  await expect(page.locator('[data-wallet="open"]')).toBeVisible();
  // Room to scroll in, however short the member's page
  await page.addStyleTag({ content: 'body { padding-bottom: 1200px }' });
  const top = async (part: Locator) => (await part.boundingBox())?.y ?? 0;
  /** The passes' top at `at`, reached from `past` px further on */
  const arrive = async (at: number, past: number) => {
    const by = (await top(passes)) - at;
    await page.evaluate((y) => window.scrollBy(0, y), by + past);
    await twoFrames(page);
    await page.evaluate((y) => window.scrollBy(0, y), -past);
    await twoFrames(page);
  };
  for (const at of [117, 60, -200]) {
    // From further down, so the pill is there: it ends at 80
    await arrive(at, 120);
    await expect(page.locator('html')).toHaveAttribute(
      'data-header-mode',
      'floating',
    );
    await expect
      .poll(async () => Math.round(await top(inner)))
      .toBe(Math.max(96, at));
    // From further up, so it's away
    await arrive(at - 20, -40);
    await expect(page.locator('html')).toHaveAttribute(
      'data-header-mode',
      'hidden',
    );
    await expect
      .poll(async () => Math.round(await top(inner)))
      .toBe(Math.max(32, at - 20));
  }
  // Another one, pressed while the pill is there, opens clear of it too
  await arrive(-40, 120);
  await page.locator('[data-wallet-pass="plex"] a[href*="app=plex"]').click();
  const plex = page.locator('[data-pass-page="plex"] [data-pass-inner]');
  await expect(page.locator('[data-wallet="open"]')).toBeVisible();
  await expect.poll(async () => Math.round(await top(plex))).toBe(96);
});

// The column shrank to the shorter panel, and the page scrolled up by itself
test('Connected apps: a shorter pass opened at the foot of the page leaves the page where it was', async ({
  context,
  page,
}) => {
  await page.setViewportSize({ height: 1200, width: 1440 });
  await signInAs(context, 'alex');
  await linkFive();
  await page.goto('/settings/connected-apps?app=netflix');
  const plex = page.locator('[data-wallet-pass="plex"] a[href*="app=plex"]');
  await expectHydrated(plex);
  await page.addStyleTag({
    content: `[data-pass-page="netflix"] [data-pass-inner] { min-height: 1600px }
      [data-pass-page="plex"] [data-pass-blocks] { display: none }`,
  });
  await twoFrames(page);
  await page.evaluate(() =>
    window.scrollTo(0, document.documentElement.scrollHeight),
  );
  await twoFrames(page);
  const at = await page.evaluate(() => window.scrollY);
  // Pressed without Playwright bringing it into view first
  await plex.dispatchEvent('click');
  await expect(page.locator('[data-pass-page="plex"][data-on]')).toBeVisible();
  await expect(page.locator('[data-wallet="open"]')).toBeVisible();
  await twoFrames(page);
  expect(await page.evaluate(() => window.scrollY)).toBe(at);
});

// The confirm is taller than the row it replaces: at the foot of the view its
// button was cut off. The page scrolls it into view
for (const width of [390, 1440]) {
  test(`Connected apps at ${width}: Disconnect at the foot of the view shows its whole confirm`, async ({
    context,
    page,
  }) => {
    await page.setViewportSize({ height: 560, width });
    await signInAs(context, 'rae');
    await page.goto('/settings/connected-apps?app=plex');
    const opened = page.locator('[data-pass-page="plex"][data-on]');
    const ask = opened.getByRole('button', { name: 'Disconnect' });
    await expectHydrated(ask);
    await ask.evaluate((node) => node.scrollIntoView({ block: 'end' }));
    await ask.click();
    await expect(opened.getByRole('button', { name: 'Cancel' })).toBeFocused();
    const confirm = opened.getByRole('button', { name: 'Disconnect' });
    await expect
      .poll(async () => {
        const box = await confirm.boundingBox();
        return box ? 560 - box.y - box.height : Number.NaN;
      })
      .toBeGreaterThanOrEqual(24);
  });
}

// Next takes the page an action draws again for another one (the pass's
// address was never its own) and goes to the top. And pausing puts Resume
// above the options: they stay under the finger, focus goes without a scroll
for (const width of [390, 1440]) {
  test(`Connected apps at ${width}: pausing Plex in an open pass leaves the page where it was`, async ({
    context,
    page,
  }) => {
    await page.setViewportSize({ height: 560, width });
    await signInAs(context, 'rae');
    await page.goto('/settings/connected-apps');
    const head = page.getByRole('link', { exact: true, name: 'Plex' });
    await expectHydrated(head);
    await head.click();
    await expect(page).toHaveURL(/app=plex$/);
    // Its movement done: till then everything is on its way
    await expect(page.locator('[data-wallet="open"]')).toBeVisible();
    const opened = page.locator('[data-pass-page="plex"]');
    const pause = opened.getByRole('switch');
    // The page's own top out of sight: Next leaves one in view where it is
    await pause.evaluate((node) => node.scrollIntoView({ block: 'center' }));
    const route = page.getByTestId('route-settings-connected-apps');
    expect((await route.boundingBox())?.y).toBeLessThan(0);
    const topOf = async (locator: Locator) =>
      (await locator.boundingBox())?.y ?? Number.NaN;
    const options = opened
      .locator('section')
      .filter({ hasText: 'Whose plays count' });
    const row = await topOf(pause);
    const block = await topOf(options);
    // The server's answer waits until the press itself has been measured
    let answer = () => {};
    const asked = new Promise<void>((resolve) => {
      answer = resolve;
    });
    await page.route('**/settings/connected-apps*', async (request) => {
      if (request.request().method() === 'POST') {
        await asked;
      }
      await request.fallback();
    });
    await pause.click();
    const resume = opened.getByRole('button', { name: 'Resume' });
    await expect(resume).toBeFocused();
    await twoFrames(page);
    expect(Math.abs((await topOf(options)) - block)).toBeLessThan(1);
    answer();
    // The menu's line comes with the page the server draws again
    await expect(
      page
        .locator('a[href="/settings/connected-apps"]')
        .filter({ hasText: 'paused' }),
    ).toHaveCount(1);
    await twoFrames(page);
    expect(Math.abs((await topOf(options)) - block)).toBeLessThan(1);
    // Resumed, the switch is back where it was pressed
    await page.keyboard.press('Enter');
    await expect(pause).toBeFocused();
    await twoFrames(page);
    expect(Math.abs((await topOf(pause)) - row)).toBeLessThan(1);
  });
}
