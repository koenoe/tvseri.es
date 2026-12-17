import {
  type Box,
  type Boxes,
  expectSameBox,
  NONE,
  parityTable,
  TOLERANCE,
} from './helpers/parity';
import { namedViewports, VIEWPORTS } from './helpers/placeholders';
import { signInAs } from './helpers/session';
import { setupAt } from './helpers/setupSteps';
import { measureParity } from './helpers/shellParity';
import { type Browser, expect, test } from './helpers/test';

// Shell mechanism: `instant()` (`helpers/shellParity.ts`); the shell is the prerendered page `instant()` holds, with the welcome's pre-paint script applied (`data-welcome-step` and `data-welcome-device`).

/**
 * Placeholder parity for the welcome (`/welcome`, `WelcomeSkeleton`): the
 * static shell draws the step `?step=` opens, and every part of it is where
 * the page puts it when it streams in. The whole page swaps at once, so the
 * layout-shift score can't see a jump: the boxes are the check. A step's
 * title and line are its words, drawn unseen in their own classes, so they
 * wrap where the page's do at every width (owner's rule: zero shift).
 */

const STEPS = [
  'intro',
  'services',
  'watching',
  'watched',
  'username',
  'history',
] as const;
type Step = (typeof STEPS)[number];

const HEAD = ['welcome-steps', 'welcome-head', 'welcome-title', 'welcome-body'];

/** What each step's placeholder holds, by name (`data-placeholder`/`data-slot`) */
const PARTS: Readonly<Record<Step, ReadonlyArray<string>>> = {
  history: [...HEAD, 'welcome-history', 'welcome-foot'],
  intro: ['welcome-intro', 'welcome-pill', 'welcome-title', 'welcome-body'],
  services: [...HEAD, 'welcome-pill', 'welcome-card', 'welcome-foot'],
  username: [
    ...HEAD,
    'welcome-username-card',
    'welcome-preview-card',
    'welcome-foot',
  ],
  watched: [
    ...HEAD,
    'welcome-search',
    'welcome-tabs',
    'welcome-grid',
    'welcome-tile',
    'welcome-foot',
  ],
  watching: [
    ...HEAD,
    'welcome-search',
    'welcome-grid',
    'welcome-tile',
    'welcome-foot',
  ],
};

/**
 * The grid's length is its suggestions' (a page, often more than the
 * viewport fits): its place and width are exact, its height is the data's
 */
const DATA_HEIGHT = new Set(['welcome-grid']);

/**
 * The pill names today's top series, read with the page: its line and
 * height are exact, its width (and, centred, its x) is the title's
 */
const DATA_WIDTH = new Set(['welcome-pill']);

/**
 * The first box on screen of each name: the shell holds every step's
 * placeholder (`name#1`… in document order), shown only on its own step
 */
function onScreen(boxes: Boxes): Boxes {
  const first: Record<string, Box> = {};
  for (const [key, box] of Object.entries(boxes)) {
    const name = key.replace(/#\d+$/, '');
    if (!first[name] && box.height > 0) {
      first[name] = box;
    }
  }
  return first;
}

const pathOf = (step: Step) =>
  step === 'intro' ? '/welcome' : `/welcome?step=${step}`;

async function measureStep(
  browser: Browser,
  baseURL: string | undefined,
  step: Step,
  viewport: Readonly<{ height: number; width: number }>,
  userAgent?: string,
) {
  const context = await browser.newContext({ userAgent, viewport });
  await signInAs(context, 'nina');
  // as the welcome's run leaves her: every step before this one done (the
  // services picked, so Watching's tiles name theirs and Watched has their tab)
  if (step !== 'intro') {
    await setupAt('nina', step);
  }
  const page = await context.newPage();
  const measured = await measureParity(page, {
    baseURL,
    goto: () => page.goto(pathOf(step)),
    ready: () =>
      expect(
        page.locator('[data-placeholder="welcome-title"]:visible').first(),
      ).toBeVisible(),
  });
  await context.close();
  // the last step's streaming cards on screen (`historyFitCount`)
  const services = Object.entries(measured.slots).filter(
    ([key, box]) => key.startsWith('welcome-service') && box.height > 0,
  ).length;
  return {
    ...measured,
    placeholders: onScreen(measured.placeholders),
    services,
    slots: onScreen(measured.slots),
  };
}

function expectStep(
  measured: Awaited<ReturnType<typeof measureStep>>,
  step: Step,
) {
  for (const name of PARTS[step]) {
    const placeholder = measured.placeholders[name];
    expect(placeholder, `placeholder ${name} was not on screen`).toBeDefined();
    const content = measured.slots[name] ?? NONE;
    if (DATA_WIDTH.has(name)) {
      for (const key of ['y', 'height'] as const) {
        expect(
          Math.abs(content[key] - (placeholder ?? NONE)[key]),
          `${name}: ${key}`,
        ).toBeLessThanOrEqual(TOLERANCE);
      }
      continue;
    }
    expectSameBox(name, placeholder ?? NONE, content, {
      heightTolerance: DATA_HEIGHT.has(name)
        ? Number.POSITIVE_INFINITY
        : undefined,
    });
  }
}

for (const viewport of namedViewports('phone', 'desktop')) {
  test.describe(`welcome placeholders at ${viewport.width}px`, () => {
    for (const step of STEPS) {
      test(`${step}: every part is where the page puts it`, async ({
        baseURL,
        browser,
      }) => {
        const measured = await measureStep(browser, baseURL, step, viewport);
        console.log(parityTable(measured, `welcome ${step} ${viewport.name}`));
        expectStep(measured, step);
      });
    }
  });
}

/** An iPad in portrait: 768 wide, where the display-size title wraps */
const TALL_TABLET = { height: 1024, width: 768 } as const;

// From md to lg a title wraps (`HEAD_TITLE`); its ghost is its words, so it
// wraps there too
test('services at 768×1024: the two-line title holds its place', async ({
  baseURL,
  browser,
}) => {
  const measured = await measureStep(browser, baseURL, 'services', TALL_TABLET);
  console.log(parityTable(measured, 'welcome services tablet'));
  // two lines, or this measured nothing the phone and desktop runs don't
  expect(measured.slots['welcome-title']?.height).toBeGreaterThan(100);
  expectStep(measured, 'services');
});

// Owner rule 16 Dec 2026: the last step shows the services that fit above
// the bar with More and Plex's group (`historyFitCount`), two at least, the
// answer's three at most, and the ghost shows the same on frame 0
// (900: passes-spec w1, three with Plex's row above the bar)
for (const [height, cards] of [
  [800, 2],
  [900, 3],
] as const) {
  test(`history at 1440×${height}: ${cards} services, the ghost's count`, async ({
    baseURL,
    browser,
  }) => {
    const measured = await measureStep(browser, baseURL, 'history', {
      height,
      width: 1440,
    });
    console.log(parityTable(measured, `welcome history 1440x${height}`));
    expectStep(measured, 'history');
    expect(measured.services).toBe(cards);
    if (cards === 3) {
      // where three fit, Plex's group ends above the bar
      const plex = measured.slots['welcome-plex'] ?? NONE;
      const foot = measured.slots['welcome-foot'] ?? NONE;
      expect(plex.y + plex.height).toBeLessThanOrEqual(foot.y);
    }
  });
}

// A phone is drawn the last step off Chromium on a computer: the card that
// says to connect on a computer, and its own line (`data-welcome-device`)
test('history on an iPhone: the computer card holds its place', async ({
  baseURL,
  browser,
}) => {
  const measured = await measureStep(
    browser,
    baseURL,
    'history',
    VIEWPORTS.phone,
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  );
  console.log(parityTable(measured, 'welcome history iphone'));
  expectStep(measured, 'history');
});
