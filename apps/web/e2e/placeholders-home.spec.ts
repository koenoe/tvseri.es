import { SETUP_PARTS, type SetupPart } from '@tvseri.es/schemas';
import { SETUP_HINT_KEY } from '@/lib/viewer/setupHintKey';
import { SLOT_HINT_KEY, WEEK_HINT_KEY } from '../src/lib/viewer/htmlHints';
import { BECAUSE_YOU_WATCHED, MORE_GENRE } from './fixtures/home/personal';
import { storedHint } from './helpers/hints';
import { instant } from './helpers/instant';
import { afterRelease } from './helpers/instantRelease';
import {
  type Boxes,
  expectParity,
  expectSameBox,
  NONE,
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
import { fontsSettled } from './helpers/viewport';

// Shell mechanism: `instant()` (`helpers/shellParity.ts`); the shell is the prerendered page `instant()` holds, with the viewer's pre-paint hint applied.

/**
 * Placeholder parity for Home (`helpers/shellParity.ts`). Signed out, the
 * shared sections are `use cache` content prerendered into the shell. Signed
 * in, each holds its placeholder until the viewer's own plan streams in
 * (`SharedRow`), beside their own rows: Finish setting up, Continue watching
 * or (an empty Up next) nothing. The pre-paint script says which
 * (`data-home-slot`, `htmlHints.ts`: what the slot drew on the viewer's last
 * visit, else as their library says), so the shell shows the right size
 * before the first paint.
 */

const VIEWPORTS = namedViewports('desktop', 'phone');

for (const viewport of VIEWPORTS) {
  test.describe(`home ${viewport.name}`, () => {
    test.use({ viewport });

    test('every section, a member (alex)', async ({
      baseURL,
      context,
      page,
    }) => {
      await signInAs(context, 'alex');
      await setLibraryHint(context, 'alex', [136315]);
      await routeTrendingLogos(context);
      // everyone's wall, as the placeholder is laid out: their own pictures
      // change its boxes, never its height (`BingeWall`)
      await stubFault('alex', {
        body: { date: '', walls: [] },
        mode: 'answer',
        path: '/me/home/binge-wall',
      });
      // and rows from what they watched, which hold their place until then
      await stubFault('alex', {
        body: BECAUSE_YOU_WATCHED,
        mode: 'answer',
        path: '/me/home/because-you-watched',
      });
      await stubFault('alex', {
        body: MORE_GENRE,
        mode: 'answer',
        path: '/me/home/more-genre',
      });
      // a first visit stores This week's ticket count: on a phone the second
      // draws that many ticket placeholders (alex has three, so no fold pill)
      await page.goto('/');
      await expect(page.locator('[data-slot="this-week"]')).toBeVisible();
      await expect
        .poll(async () => (await storedHint(page, WEEK_HINT_KEY))?.n)
        .toBe(3);
      let held: Awaited<ReturnType<typeof partsOf>> = {};
      const parity = await measureParity(page, {
        baseURL,
        goto: () => page.goto('/'),
        ready: async () => {
          await expect(
            page.locator('[data-placeholder="continue"]'),
          ).toBeVisible();
          await fontsSettled(page);
          held = await partsOf(page, 'data-placeholder');
        },
        shot: `home-${viewport.name}`,
      });
      console.log(parityTable(parity, `home ${viewport.name}`));
      // Continue watching, and inside it the Up next card (the shared card's
      // own ghost, `components/up-next`) and the In progress lane (built from
      // the same layout, `continueLayout.ts`), then every row under it
      expectParity(parity, {
        names: [
          'continue',
          'up-next-card',
          'continue-lane',
          'this-week',
          'top-picks',
          'pick-one',
          'new-this-week',
          'because-you-watched',
          'binge-wall',
          'premieres',
          'stills',
          'more-genre',
          'whats-on',
        ],
      });
      // and inside a block, each part where its placeholder had it
      const drawn = await partsOf(page, 'data-slot');
      expect(Object.keys(held)).toEqual(Object.keys(drawn));
      for (const [part, box] of Object.entries(held)) {
        expectSameBox(part, box, drawn[part] ?? NONE);
      }
    });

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

    // the rest of Finish setting up once, at 1440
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

/**
 * The parts of each block with a placeholder of its own on screen, in document coordinates: the
 * wall's pieces, and in the two cards the heading, the headline and "Open"
 * of the stills, their picture and grid, and What's on's screen and remote.
 */
const partsOf = (
  page: Page,
  attribute: 'data-placeholder' | 'data-slot',
): Promise<Boxes> =>
  page.evaluate((attr) => {
    // signed in, the page holds a hidden copy too (`SharedRow`)
    const shown = (name: string) =>
      [...document.querySelectorAll(`[${attr}="${name}"]`)].find(
        (element) => element.getClientRects().length > 0,
      );
    const parts: Record<string, Element | null | undefined> = {};
    [...(shown('binge-wall')?.children ?? [])].forEach((child, index) => {
      parts[`wall ${index}`] = child;
    });
    const label = shown('stills')?.querySelector('h2');
    const [, headline, open, content] = label?.parentElement?.children ?? [];
    parts['stills label'] = label;
    parts['stills headline'] = headline;
    parts['stills open'] = open;
    parts['stills picture'] = content?.children[0];
    parts['stills grid'] = content?.children[1];
    const onAir = shown('whats-on')?.querySelector('h2');
    const remote = onAir?.parentElement?.parentElement;
    parts['whats-on label'] = onAir;
    parts['whats-on remote'] = remote;
    parts['whats-on screen'] = remote?.previousElementSibling;
    return Object.fromEntries(
      Object.entries(parts).map(([name, element]) => {
        const box = element?.getBoundingClientRect();
        return [
          name,
          {
            height: box?.height ?? 0,
            width: box?.width ?? 0,
            x: (box?.x ?? 0) + window.scrollX,
            y: (box?.y ?? 0) + window.scrollY,
          },
        ];
      }),
    );
  }, attribute);
