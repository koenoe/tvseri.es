import { HOME_MOMENTS_VERSION } from '@tvseri.es/constants';
import type { Premiere, TvSeries } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** The API by path: a value, or an Error to throw */
let replies: Record<string, unknown> = {};

// Built in vi.hoisted: `restoreMocks` would drop an implementation set later
const { apiFetch, cacheLife } = vi.hoisted(() => ({
  apiFetch: vi.fn(async (path: string, _options?: unknown) => {
    const reply = replies[path];
    if (reply instanceof Error) {
      throw reply;
    }
    return reply;
  }),
  cacheLife: vi.fn(),
}));

vi.mock('next/cache', () => ({ cacheLife, cacheTag: vi.fn() }));
// The real client but its fetch: ApiError and isUpstreamFailure as they are
vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/client')>()),
  apiFetch,
}));

const { ApiError } = await import('@/lib/api/client');
const { getFeature, getSharedRows, getSpotlight, getToy } = await import(
  './home'
);

const RUNS = { numRuns: 60, seed: 20261130 } as const;
const DAY_MS = 86_400_000;

const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);
/** A page's day, 2026 to 2030 */
const aDay = fc
  .integer({ max: Date.UTC(2030, 11, 31), min: Date.UTC(2026, 0, 1) })
  .map((ms) => isoDay(ms));
const dayFrom = (day: string, offset: number) =>
  isoDay(Date.parse(day) + offset * DAY_MS);
const daysFrom = (day: string, date: string) =>
  Math.round((Date.parse(date) - Date.parse(day)) / DAY_MS);

/** The API's window is yesterday..tomorrow of the clock: `day` is today */
const clockOn = (day: string) => {
  vi.setSystemTime(new Date(`${day}T12:00:00Z`));
};

const show = (id: number, backdrop = true) =>
  ({
    backdropImage: backdrop ? 'b' : undefined,
    id,
    posterImage: 'p',
    title: `Show ${id}`,
  }) as TvSeries;

/** A premiere some days around the page's day, with or without its image */
const aPremiere = (day: string) =>
  fc
    .record({
      backdrop: fc.boolean(),
      id: fc.integer({ max: 40, min: 1 }),
      offset: fc.integer({ max: 20, min: -3 }),
    })
    .map(
      ({ backdrop, id, offset }): Premiere => ({
        date: dayFrom(day, offset),
        daysAway: 99,
        isBig: true,
        kind: 'season-premiere',
        release: 'weekly',
        seasonNumber: 2,
        series: show(id, backdrop),
      }),
    );

/** Each day read answers for the day, stands in with the day before, or fails */
type Answer = 'day' | 'stand-in' | 'fails';
const ANSWERS: ReadonlyArray<Answer> = ['day', 'stand-in', 'fails'];

const answered = <T>(answer: Answer, day: string, value: T) =>
  answer === 'fails'
    ? new ApiError(503)
    : { ...value, date: answer === 'day' ? day : dayFrom(day, -1) };

const setUp = (
  day: string,
  answers: Readonly<{
    feature: Answer;
    newThisWeek: Answer;
    premieres: Answer;
    toy: Answer;
  }>,
  premieres: ReadonlyArray<Premiere> = [],
) => {
  clockOn(day);
  replies = {
    '/collection/most-popular-this-month': [show(1), show(2)],
    '/collection/top-rated': [show(3), show(4)],
    '/collection/trending': [
      ...Array.from({ length: 14 }, (_, index) =>
        show(index + 10, index % 3 !== 0),
      ),
    ],
    '/home/feature': answered(answers.feature, day, {
      feature: {
        kind: 'countdown',
        premieres: premieres.filter((item) => !!item.series.backdropImage),
      },
    }),
    '/home/hidden-gems': [show(5)],
    '/home/new-this-week': answered(answers.newThisWeek, day, { items: [] }),
    '/home/toy': answered(answers.toy, day, {
      toy: { kind: 'versus', pairs: [] },
    }),
    '/premieres': answered(answers.premieres, day, {
      countdown: { isDue: false, items: [] },
      items: premieres,
    }),
  };
  apiFetch.mockClear();
  cacheLife.mockClear();
};

const ALL_DAY = {
  feature: 'day',
  newThisWeek: 'day',
  premieres: 'day',
  toy: 'day',
} as const;

const queryOf = (path: string) =>
  apiFetch.mock.calls
    .filter(([called]) => called === path)
    .map(([, options]) => (options as { query?: unknown } | undefined)?.query);

/** What the API answers for a moment of the day */
type MomentAnswer =
  | Readonly<{ kind: 'build'; offset: number }>
  | Readonly<{ kind: 'none' }>
  | Readonly<{ kind: 'outage' }>;

const momentAnswer: fc.Arbitrary<MomentAnswer> = fc.oneof(
  // The asked day's build, or another day's standing in
  fc.record({
    kind: fc.constant('build' as const),
    offset: fc.integer({ max: 2, min: -2 }),
  }),
  fc.constant({ kind: 'none' as const }),
  fc.constant({ kind: 'outage' as const }),
);

const momentReply = (
  moment: 'feature' | 'toy',
  day: string,
  reply: MomentAnswer,
) => {
  if (reply.kind === 'outage') {
    return new ApiError(503);
  }
  if (reply.kind === 'none') {
    return null;
  }
  const date = dayFrom(day, reply.offset);
  return moment === 'feature'
    ? { date, feature: { kind: 'spotlight', series: [] } }
    : { date, toy: { kind: 'versus' } };
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('Home’s shared loaders (properties)', () => {
  it('a moment asks once with its version, for any day in the API’s window, and keeps a stand-in or an outage only for the outage life (home-25, home-27)', async () => {
    await fc.assert(
      fc.asyncProperty(
        aDay,
        fc.constantFrom('feature' as const, 'toy' as const),
        // Home asks for yesterday, today or tomorrow (the API's window)
        fc.integer({ max: 1, min: -1 }),
        momentAnswer,
        async (today, moment, dayOffset, reply) => {
          clockOn(today);
          const day = dayFrom(today, dayOffset);
          const path = moment === 'feature' ? '/home/feature' : '/home/toy';
          replies = { [path]: momentReply(moment, day, reply) };
          apiFetch.mockClear();
          cacheLife.mockClear();

          await (moment === 'feature' ? getFeature(day) : getToy(day));

          // The version is in the request URL, so the CDN's copy misses too
          expect(apiFetch).toHaveBeenCalledTimes(1);
          expect(queryOf(path)).toEqual([
            { date: day, v: HOME_MOMENTS_VERSION },
          ]);
          const standIn = reply.kind === 'build' && reply.offset !== 0;
          expect(cacheLife.mock.calls).toEqual([
            [standIn || reply.kind === 'outage' ? 'unavailable' : 'medium'],
          ]);
        },
      ),
      { ...RUNS, numRuns: 150 },
    );
  });

  it('asks every day read with the page’s day, and the moments with their version (home-24, home-27)', async () => {
    await fc.assert(
      fc.asyncProperty(aDay, async (day) => {
        setUp(day, ALL_DAY);
        await getSharedRows(day);
        const moment = { date: day, v: HOME_MOMENTS_VERSION };
        expect(queryOf('/home/feature')).toEqual([moment]);
        expect(queryOf('/home/toy')).toEqual([moment]);
        expect(queryOf('/premieres')).toEqual([{ date: day }]);
        expect(queryOf('/home/new-this-week')).toEqual([{ date: day }]);
      }),
      RUNS,
    );
  });

  it('keeps another day’s stand-in or a failed read only for the outage life (home-25, home-27)', async () => {
    // every one of the 81 ways the four day reads can answer: a lone
    // degraded read is 1 in 81 and a random sample misses most of them
    const combos = ANSWERS.flatMap((feature) =>
      ANSWERS.flatMap((newThisWeek) =>
        ANSWERS.flatMap((premieres) =>
          ANSWERS.map((toy) => ({ feature, newThisWeek, premieres, toy })),
        ),
      ),
    );
    await fc.assert(
      fc.asyncProperty(aDay, fc.constantFrom(...combos), async (day, each) => {
        setUp(day, each);
        await getFeature(day);
        expect(cacheLife).toHaveBeenLastCalledWith(
          each.feature === 'day' ? 'medium' : 'unavailable',
        );
        await getToy(day);
        expect(cacheLife).toHaveBeenLastCalledWith(
          each.toy === 'day' ? 'medium' : 'unavailable',
        );
        await getSharedRows(day);
        const degraded = Object.values(each).some((answer) => answer !== 'day');
        expect(cacheLife).toHaveBeenLastCalledWith(
          degraded ? 'unavailable' : 'short',
        );
      }),
      { ...RUNS, examples: combos.map((each) => ['2026-11-30', each]) },
    );
  });

  it('draws only premieres with their image, counted from the page’s day, none aired (home-31)', async () => {
    const dayAndPremieres = aDay.chain((day) =>
      fc.tuple(
        fc.constant(day),
        fc.uniqueArray(aPremiere(day), {
          maxLength: 10,
          selector: (item) => item.series.id,
        }),
      ),
    );
    await fc.assert(
      fc.asyncProperty(dayAndPremieres, async ([day, premieres]) => {
        setUp(day, ALL_DAY, premieres);
        const rows = await getSharedRows(day);
        const drawn = [
          ...(Array.isArray(rows.premieres) ? rows.premieres : []),
          ...(rows.feature &&
          !('unavailable' in rows.feature) &&
          rows.feature.kind === 'countdown'
            ? rows.feature.premieres
            : []),
        ];
        for (const item of drawn) {
          expect(item.series.backdropImage).toBeTruthy();
          expect(item.daysAway).toBeGreaterThanOrEqual(0);
          expect(item.daysAway).toBe(daysFrom(day, item.date));
        }
      }),
      RUNS,
    );
  });

  it('the spotlight is trending’s first ten with a backdrop, the same on the planned page (home-11)', async () => {
    await fc.assert(
      fc.asyncProperty(aDay, async (day) => {
        setUp(day, ALL_DAY);
        const spotlight = await getSpotlight();
        const trending = replies['/collection/trending'] as TvSeries[];
        expect(spotlight).toEqual(
          trending.filter((item) => item.backdropImage).slice(0, 10),
        );
        expect((await getSharedRows(day)).spotlight).toEqual(spotlight);
      }),
      { ...RUNS, numRuns: 10 },
    );
  });
});
