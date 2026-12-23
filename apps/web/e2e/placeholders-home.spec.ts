import { SETUP_PARTS, type SetupPart } from '@tvseri.es/schemas';
import { SETUP_HINT_KEY } from '@/lib/viewer/setupHintKey';
import { SLOT_HINT_KEY, WEEK_HINT_KEY } from '../src/lib/viewer/htmlHints';
import { storedHint } from './helpers/hints';
import { instant } from './helpers/instant';
import { afterRelease } from './helpers/instantRelease';
import {
  expectParity,
  parityTable,
  readShifts,
  SHIFT_OBSERVER,
  TOLERANCE,
} from './helpers/parity';
import { namedViewports } from './helpers/placeholders';
import { routeTrendingLogos } from './helpers/png';
import { setLibraryHint, signInAs, stubFault } from './helpers/session';
import {
  SETUP_ART_STEPS,
  setupAt,
  setupParityNames,
} from './helpers/setupSteps';
import { measureParity } from './helpers/shellParity';
import { expect, type Page, test } from './helpers/test';

// Shell mechanism: `instant()` (`helpers/shellParity.ts`); the shell is the prerendered page `instant()` holds, with the viewer's pre-paint hint applied.

/**
 * Placeholder parity for Home's viewer holes (`helpers/shellParity.ts`). The
 * shared sections (the spotlight, the rows, the day's moments) are
 * `use cache` content prerendered into the shell, so what streams in per
 * viewer is Finish setting up, Continue watching or (an empty Up next) nothing.
 * The pre-paint script says which (`data-home-slot`, `htmlHints.ts`: what
 * the slot drew on the viewer's last visit, else as their library says), so
 * the shell shows the right size before the first paint.
 *
 * The shared sections' own placeholders (Premieres, Today's feature and toy
 * by the day's kind, the rows' caption lines, Go deeper, Weekend…) only show
 * when the API cannot answer in time: they are measured against the loaded
 * sections on a dev server with a slow stub API.
 */

const VIEWPORTS = namedViewports('desktop', 'phone');

for (const viewport of VIEWPORTS) {
  test.describe(`home ${viewport.name}`, () => {
    test.use({ viewport });

    if (viewport.name === 'phone') {
      // One width per page type: the phone, where This week also draws its
      // ticket placeholders from the stored count
      test('Continue watching, a member (alex)', async ({
        baseURL,
        context,
        page,
      }) => {
        await signInAs(context, 'alex');
        await setLibraryHint(context, 'alex', [136315]);
        await routeTrendingLogos(context);
        // a first visit stores This week's ticket count: on a phone the second
        // draws that many ticket placeholders (alex has three, so no fold pill)
        await page.goto('/');
        await expect(page.locator('[data-slot="this-week"]')).toBeVisible();
        await expect
          .poll(async () => (await storedHint(page, WEEK_HINT_KEY))?.n)
          .toBe(3);
        const parity = await measureParity(page, {
          baseURL,
          goto: () => page.goto('/'),
          ready: () =>
            expect(page.locator('[data-placeholder="continue"]')).toBeVisible(),
          shot: `home-continue-${viewport.name}`,
        });
        console.log(parityTable(parity, `home continue ${viewport.name}`));
        // the section, and inside it the Up next card (the shared card's own
        // ghost, `components/up-next`) and the In progress lane (built from
        // the same layout, `continueLayout.ts`): the ghosts are where the
        // content lands; and This week for you under it
        expectParity(parity, {
          names: ['continue', 'up-next-card', 'continue-lane', 'this-week'],
        });
      });
    }

    // A new viewer with setup open gets Finish setting up (and the empty states
    // under it) held on the next first paint (`SETUP_HINT_KEY` -> `data-setup`).
    // Its heading and body are the next step's words, so its height is the
    // step's: every step on a phone, where they wrap most; at 1440, where its
    // art shows, the services grid and Watched's poster fan
    const setupSteps: ReadonlyArray<SetupPart> =
      viewport.name === 'phone' ? SETUP_PARTS : SETUP_ART_STEPS;
    for (const step of setupSteps) {
      test(`Finish setting up, a new viewer at ${step} (the setup hint)`, async ({
        baseURL,
        context,
        page,
      }) => {
        await signInAs(context, 'nina');
        await setupAt('nina', step);
        await setLibraryHint(context, 'nina', [136315]);
        await routeTrendingLogos(context);
        await page.goto('/');
        // open, at nina's next step (`persistSetupHint`'s count and step)
        await expect
          .poll(async () => (await storedHint(page, SETUP_HINT_KEY))?.n)
          .toBe(step);
        const parity = await measureParity(page, {
          baseURL,
          goto: () => page.goto('/'),
          ready: () =>
            expect(page.locator('[data-placeholder="setup"]')).toBeVisible(),
        });
        console.log(
          parityTable(
            parity,
            `home finish setting up ${step} ${viewport.name}`,
          ),
        );
        expectParity(parity, {
          names: setupParityNames(step, viewport.name !== 'phone'),
        });
      });
    }

    test('What to binge: the placeholder has the wall’s boxes', async ({
      page,
    }) => {
      await page.goto('/dev/home');
      // visible, not attached: see Today's feature below
      await expect(page.locator('#binge-wall-ghost > *')).toBeVisible();
      const [loaded, ghost] = await page.evaluate(() =>
        ['#binge-wall', '#binge-wall-ghost'].map((id) => {
          const frame = document.querySelector(`${id} > *`);
          const from = frame?.getBoundingClientRect();
          return [frame, ...(frame?.children ?? [])].map((element) => {
            const box = element?.getBoundingClientRect();
            return [
              (box?.x ?? 0) - (from?.x ?? 0),
              (box?.y ?? 0) - (from?.y ?? 0),
              box?.width ?? 0,
              box?.height ?? 0,
            ].map(Math.round);
          });
        }),
      );
      expect(loaded?.[0]?.[3]).toBeGreaterThan(0);
      expect(ghost).toEqual(loaded);
    });

    // the rest of Finish setting up and the day's moments once, at 1440
    if (viewport.name !== 'desktop') {
      return;
    }

    // A member's first Home on a browser without the setup hint (after the
    // welcome shipped, most members): the card's space wasn't held, so it
    // pushed the page down once. Every other hint is the member's own, from
    // an earlier visit, so only the setup hint is missing and the whole
    // page's load must not move. (No held read: the server gives up on one
    // after 10s, and a slow runner's page takes longer than that to come in.)
    test('Finish setting up, a member without the setup hint: nothing moves, the next visit holds it', async ({
      page,
      context,
    }) => {
      await signInAs(context, 'nina');
      await setLibraryHint(context, 'nina', [136315]);
      await routeTrendingLogos(context);
      const setupStep = async () =>
        (await storedHint(page, SETUP_HINT_KEY))?.n ?? null;
      await page.goto('/');
      await expect.poll(setupStep).toBe('services');
      await expect.poll(() => drawnSlot(page)).not.toBeNull();
      await expect.poll(() => storedHint(page, WEEK_HINT_KEY)).not.toBeNull();
      await page.evaluate(
        (key) => localStorage.removeItem(key),
        SETUP_HINT_KEY,
      );

      await page.addInitScript(SHIFT_OBSERVER);
      await page.goto('/');
      // the card is in (its hint written again), held back for this view
      await expect
        .poll(setupStep, { timeout: afterRelease() })
        .toBe('services');
      await expect(page.locator('[data-placeholder]:visible')).toHaveCount(0, {
        timeout: afterRelease(),
      });
      await expect(page.locator('[data-slot="setup"]')).toBeHidden();
      const { cls, shifts } = await readShifts(page);
      expect(shifts).toEqual([]);
      expect(cls).toBe(0);

      // the next visit knows: the card shows in the space held for it
      await page.goto('/');
      await expect(page.locator('[data-slot="setup"]')).toBeVisible();
    });

    // A setup read that fails is not known, not closed: the card's slot
    // draws nothing
    test('Finish setting up, a failed read: nothing in its place', async ({
      page,
      context,
    }) => {
      await signInAs(context, 'nina');
      await setLibraryHint(context, 'nina', [136315]);
      await routeTrendingLogos(context);
      await stubFault('nina', { mode: '500', path: '/me/setup' });
      await page.goto('/');
      await expect(page.locator('[data-placeholder]:visible')).toHaveCount(0, {
        timeout: afterRelease(),
      });
      await expect.poll(() => storedHint(page, WEEK_HINT_KEY)).not.toBeNull();
      await expect(page.locator('[data-slot="setup"]')).toHaveCount(0);
      // and no hint written from a read that said nothing
      expect(await storedHint(page, SETUP_HINT_KEY)).toBeNull();
    });

    // Continue watching's 454px were held for a member whose Up next is
    // empty, and closed when nothing came
    test('nothing held for a member whose Up next was empty last time', async ({
      baseURL,
      context,
      page,
    }) => {
      await signInAs(context, 'kit');
      await setLibraryHint(context, 'kit', [136315]);
      await stubFault('kit', {
        body: EMPTY_OVERVIEW,
        includes: '/me/overview',
        mode: 'answer',
      });
      await page.goto('/');
      await expect(topPicks(page)).toBeVisible();
      await expect.poll(() => drawnSlot(page)).toBe('none');
      // This week's own hint too: written after the slot's, it holds the row
      // above Top Picks on the second visit
      await expect.poll(() => storedHint(page, WEEK_HINT_KEY)).not.toBeNull();
      let held = Number.NaN;
      await instant(
        page,
        async () => {
          await page.goto('/');
          await expect(topPicks(page)).toBeVisible();
          for (const name of ['continue', 'setup']) {
            await expect(
              page.locator(`[data-placeholder="${name}"]`),
            ).toBeHidden();
          }
          held = await topOf(page);
        },
        { baseURL },
      );
      // the This week row above it streams in: its own hint holds it
      await expect(page.locator('[data-placeholder="this-week"]')).toHaveCount(
        0,
        { timeout: afterRelease() },
      );
      await expect(page.locator('[data-placeholder="top-picks"]')).toHaveCount(
        0,
      );
      expect(Math.abs((await topOf(page)) - held)).toBeLessThanOrEqual(
        TOLERANCE,
      );
    });

    test("Today's feature: the placeholder has the loaded card's boxes", async ({
      page,
    }) => {
      await page.goto('/dev/home');
      // visible, not attached: the preview streams in (a Suspense hole after
      // `connection()`) and waits in a hidden template until React swaps it
      // in; measured there every box is 0
      await expect(page.locator('#feature-ghost-countdown')).toBeVisible();
      for (const kind of FEATURE_KINDS) {
        const boxes = await page.evaluate(featureBoxes, kind);
        console.log(`${kind} ${viewport.name}`, JSON.stringify(boxes));
        expect(boxes.loaded.frame.height).toBeGreaterThan(0);
        for (const part of Object.keys(boxes.loaded) as FeaturePart[]) {
          for (const side of ['x', 'y', 'width', 'height'] as const) {
            expect(
              Math.abs(boxes.loaded[part][side] - boxes.ghost[part][side]),
              `${kind} ${part} ${side}`,
            ).toBeLessThanOrEqual(TOLERANCE);
          }
        }
      }
    });

    test("Today's toy: each kind's placeholder has the loaded toy's boxes", async ({
      page,
    }) => {
      await page.goto('/dev/home');
      // visible, not attached: see the feature test above
      await expect(page.locator('#toy-ghost-connected-by')).toBeVisible();
      // every frame is there first: What's on's comes from its island
      for (const kind of TOY_KINDS) {
        await expect(
          page.locator(`#toy-${kind} [data-slot^="toy"]`).first(),
        ).toBeVisible();
        await expect(
          page.locator(`#toy-ghost-${kind} [data-placeholder^="toy"]`).first(),
        ).toBeAttached();
      }
      for (const kind of TOY_KINDS) {
        const boxes = await page.evaluate(toyBoxes, kind);
        console.log(`${kind} ${viewport.name}`, JSON.stringify(boxes));
        expect(boxes.loaded.frame.height).toBeGreaterThan(0);
        for (const part of Object.keys(boxes.loaded) as ToyPart[]) {
          const loaded = boxes.loaded[part];
          const ghost = boxes.ghost[part];
          for (const side of ['x', 'y', 'width', 'height'] as const) {
            expect(
              Math.abs(loaded[side] - ghost[side]),
              `${kind} ${part} ${side}`,
            ).toBeLessThanOrEqual(TOLERANCE);
          }
        }
      }
    });
  });
}

const EMPTY_OVERVIEW = {
  almostDone: { closest: null, items: [] },
  catchingUp: [],
  comingUp: [],
  outNow: [],
  paused: [],
  upNext: [],
};

const topPicks = (page: Page) =>
  page.getByRole('heading', { name: /^Top Picks/ });

/**
 * A one-shot `boundingBox()` read null on a CI macOS runner right after the
 * heading passed its visibility check (the node had no box at that moment), so
 * this asks again until it has one.
 */
const topOf = async (page: Page) => {
  let top = Number.NaN;
  await expect
    .poll(async () => {
      top = (await topPicks(page).boundingBox())?.y ?? Number.NaN;
      return Number.isFinite(top);
    })
    .toBe(true);
  return top;
};

/** What the page stored as the slot's last drawing */
const drawnSlot = async (page: Page) =>
  (await storedHint(page, SLOT_HINT_KEY))?.s ?? null;

/** The toys, and the signed-in card that takes the slot on If you liked days */
const TOY_KINDS = [
  'whats-on',
  'where-set',
  'connected-by',
  'versus',
  'if-you-liked',
] as const;

/** The features whose placeholder `/dev/home` draws beside the loaded card */
const FEATURE_KINDS = [
  'stills',
  'archive',
  'did-you-know',
  'countdown',
] as const;

type FeaturePart =
  | 'controls'
  | 'frame'
  | 'heading'
  | 'headline'
  | 'open'
  | 'picture'
  | 'stills';

/**
 * Runs in the page (serialised): the feature's frame and its heading (its
 * label, `MomentLabel`), relative to the frame,
 * loaded (`#feature-<kind>`) and placeholder (`#feature-ghost-<kind>`).
 * For One season in stills also the card's other parts (its grid: the
 * headline, "Open {series}", then the season picture and the stills); for
 * Did you know "Open {series}" (its width follows the title: left out); for
 * Did you know and the countdown the dots opposite the label (`OverlineRow`).
 */
const featureBoxes = (kind: string) => {
  const read = (root: string) => {
    const frame = document.querySelector(
      `#${root} [data-slot="feature"], #${root} [data-placeholder="feature"]`,
    );
    const zero = { height: 0, width: 0, x: 0, y: 0 };
    if (!frame) {
      return { frame: zero, heading: zero };
    }
    const origin = frame.getBoundingClientRect();
    const box = (element: Element | null) => {
      if (!element) {
        return zero;
      }
      const rect = element.getBoundingClientRect();
      return {
        height: Math.round(rect.height),
        width: Math.round(rect.width),
        x: Math.round(rect.x - origin.x),
        y: Math.round(rect.y - origin.y),
      };
    };
    const heading = frame.querySelector('h2');
    const parts: Record<string, ReturnType<typeof box>> = {
      frame: { ...box(frame), x: 0, y: 0 },
      heading: box(heading),
    };
    if (kind === 'stills') {
      const card = heading?.parentElement;
      const content = card?.children[3];
      parts.headline = box(card?.children[1] ?? null);
      parts.open = box(card?.children[2] ?? null);
      parts.picture = box(content?.children[0] ?? null);
      parts.stills = box(content?.children[1] ?? null);
    }
    if (kind === 'did-you-know' || kind === 'countdown') {
      parts.controls = box(frame.querySelector('[data-overline-dots]'));
    }
    if (kind === 'did-you-know') {
      // the card: the label and the dots' row, (the deck's live region,) the
      // fact on show (in the placeholder its one fact)
      const card = heading?.closest('[data-overline]')?.parentElement;
      const slide =
        card?.querySelector('[data-shown="true"]')?.firstElementChild ??
        card?.children[1];
      // the slide's text block, its text column, "Open {series}" last
      const column = slide?.lastElementChild?.lastElementChild;
      parts.open = { ...box(column?.lastElementChild ?? null), width: 0 };
    }
    return parts;
  };
  return {
    ghost: read(`feature-ghost-${kind}`),
    loaded: read(`feature-${kind}`),
  } as Record<
    'ghost' | 'loaded',
    Record<FeaturePart, { height: number; width: number; x: number; y: number }>
  >;
};

type ToyPart = 'frame' | 'heading' | 'screen' | 'remote' | 'another';

/**
 * Runs in the page (serialised): the toy's frame (If you liked X's is
 * `toy-if-you-liked`) and, inside it, its heading (and for What's on the screen and the remote, the label row's
 * parent and its sibling; for Connected by Another path on screen), relative to the frame, for the loaded toy
 * (`#toy-<kind>`) and its placeholder (`#toy-ghost-<kind>`) on `/dev/home`.
 */
const toyBoxes = (kind: string) => {
  const read = (root: string) => {
    const frame = document.querySelector(
      `#${root} [data-slot^="toy"], #${root} [data-placeholder^="toy"]`,
    );
    const zero = { height: 0, width: 0, x: 0, y: 0 };
    if (!frame) {
      return { frame: zero };
    }
    const origin = frame.getBoundingClientRect();
    const box = (element: Element | null | undefined) => {
      if (!element) {
        return zero;
      }
      const rect = element.getBoundingClientRect();
      return {
        height: Math.round(rect.height),
        width: Math.round(rect.width),
        x: Math.round(rect.x - origin.x),
        y: Math.round(rect.y - origin.y),
      };
    };
    const heading = frame.querySelector('h2');
    const parts: Record<string, ReturnType<typeof box>> = {
      frame: { ...box(frame), x: 0, y: 0 },
      heading: box(heading),
    };
    if (kind === 'whats-on') {
      const remote = heading?.parentElement?.parentElement;
      parts.remote = box(remote);
      parts.screen = box(remote?.previousElementSibling);
    }
    if (kind === 'connected-by') {
      // the pill on screen (a button, or its flat face)
      parts.another = box(
        [...frame.querySelectorAll('button, span')].find(
          (element) =>
            element.textContent?.trim() === 'Another path' &&
            getComputedStyle(element).borderRadius !== '0px' &&
            element.getBoundingClientRect().width > 0,
        ),
      );
    }
    return parts;
  };
  return {
    ghost: read(`toy-ghost-${kind}`),
    loaded: read(`toy-${kind}`),
  } as {
    ghost: Record<
      ToyPart,
      { height: number; width: number; x: number; y: number }
    >;
    loaded: Record<
      ToyPart,
      { height: number; width: number; x: number; y: number }
    >;
  };
};
