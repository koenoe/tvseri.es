import { HOME_BUILDS_VERSION } from '@tvseri.es/constants';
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
const { getSharedRows, getSpotlight } = await import('./loaders');

const RUNS = { numRuns: 60, seed: 20261130 } as const;
const DAY_MS = 86_400_000;

const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);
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

const show = (id: number, backdrop = true, poster = true) =>
  ({
    backdropImage: backdrop ? 'b' : undefined,
    id,
    posterImage: poster ? 'p' : '',
    title: `Show ${id}`,
  }) as TvSeries;

const aPremiere = (day: string) =>
  fc
    .record({
      backdrop: fc.boolean(),
      id: fc.integer({ max: 40, min: 1 }),
      offset: fc.integer({ max: 20, min: -3 }),
      poster: fc.boolean(),
    })
    .map(
      ({ backdrop, id, offset, poster }): Premiere => ({
        date: dayFrom(day, offset),
        daysAway: 99,
        kind: 'season-premiere',
        seasonNumber: 2,
        series: show(id, backdrop, poster),
      }),
    );

/** The API's list: by day, one lead at most, none in an older answer */
const premieresArb = (day: string) =>
  fc
    .tuple(
      fc.uniqueArray(aPremiere(day), {
        maxLength: 12,
        selector: (item) => item.series.id,
      }),
      fc.nat({ max: 15 }),
    )
    .map(([list, lead]) =>
      [...list]
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((item, index) =>
          index === lead ? { ...item, lead: true as const } : item,
        ),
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
    bingeWall: Answer;
    newThisWeek: Answer;
    premieres: Answer;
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
    '/home/binge-wall': answered(answers.bingeWall, day, { walls: [] }),
    '/home/new-this-week': answered(answers.newThisWeek, day, { items: [] }),
    '/premieres': answered(answers.premieres, day, {
      items: premieres,
    }),
  };
  apiFetch.mockClear();
  cacheLife.mockClear();
};

const ALL_DAY = {
  bingeWall: 'day',
  newThisWeek: 'day',
  premieres: 'day',
} as const;

const queryOf = (path: string) =>
  apiFetch.mock.calls
    .filter(([called]) => called === path)
    .map(([, options]) => (options as { query?: unknown } | undefined)?.query);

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

const buildReply = (day: string, reply: MomentAnswer) => {
  if (reply.kind === 'outage') {
    return new ApiError(503);
  }
  if (reply.kind === 'none') {
    return null;
  }
  return { date: dayFrom(day, reply.offset), walls: [] };
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('Home’s shared loaders (properties)', () => {
  it('a day build asks once with its version, for any day in the API’s window, and keeps a stand-in or an outage only for the outage life (home-25, home-27)', async () => {
    await fc.assert(
      fc.asyncProperty(
        aDay,
        // Home asks for yesterday, today or tomorrow (the API's window)
        fc.integer({ max: 1, min: -1 }),
        momentAnswer,
        async (today, dayOffset, reply) => {
          const day = dayFrom(today, dayOffset);
          setUp(day, ALL_DAY);
          clockOn(today);
          replies['/home/binge-wall'] = buildReply(day, reply);

          await getSharedRows(day);

          // The version is in the request URL, so the CDN's copy misses too
          expect(queryOf('/home/binge-wall')).toEqual([
            { date: day, v: HOME_BUILDS_VERSION },
          ]);
          const isKept =
            reply.kind === 'none' ||
            (reply.kind === 'build' && reply.offset === 0);
          // `medium` is the build's own life, no other read's
          const lives = cacheLife.mock.calls.map(([life]) => life);
          expect(lives.filter((life) => life === 'medium')).toHaveLength(
            isKept ? 1 : 0,
          );
          expect(lives.at(-1)).toBe(isKept ? 'short' : 'unavailable');
        },
      ),
      { ...RUNS, numRuns: 150 },
    );
  });

  it('asks every day read with the page’s day, and the day builds with their version (home-24, home-27)', async () => {
    await fc.assert(
      fc.asyncProperty(aDay, async (day) => {
        setUp(day, ALL_DAY);
        await getSharedRows(day);
        const build = { date: day, v: HOME_BUILDS_VERSION };
        expect(queryOf('/home/binge-wall')).toEqual([build]);
        expect(queryOf('/premieres')).toEqual([build]);
        expect(queryOf('/home/new-this-week')).toEqual([build]);
      }),
      RUNS,
    );
  });

  it('keeps another day’s stand-in or a failed read only for the outage life (home-25, home-27)', async () => {
    // every one of the 27 ways the three day reads can answer: a lone
    // degraded read is 1 in 27 and a random sample misses most of them
    const combos = ANSWERS.flatMap((bingeWall) =>
      ANSWERS.flatMap((newThisWeek) =>
        ANSWERS.map((premieres) => ({ bingeWall, newThisWeek, premieres })),
      ),
    );
    await fc.assert(
      fc.asyncProperty(aDay, fc.constantFrom(...combos), async (day, each) => {
        setUp(day, each);
        await getSharedRows(day);
        const degraded = Object.values(each).some((answer) => answer !== 'day');
        expect(cacheLife).toHaveBeenLastCalledWith(
          degraded ? 'unavailable' : 'short',
        );
      }),
      { ...RUNS, examples: combos.map((each) => ['2026-11-30', each]) },
    );
  });

  it('draws every premiere with a poster, counted from the page’s day, none aired; the lead first while it has a backdrop, the rest by day (home-31)', async () => {
    const dayAndPremieres = aDay.chain((day) =>
      fc.tuple(fc.constant(day), premieresArb(day)),
    );
    await fc.assert(
      fc.asyncProperty(dayAndPremieres, async ([day, premieres]) => {
        setUp(day, ALL_DAY, premieres);
        const rows = await getSharedRows(day);
        const drawn: ReadonlyArray<Premiere> = Array.isArray(rows.premieres)
          ? rows.premieres
          : [];
        const due = premieres.filter(
          ({ date, series }) => date >= day && series.posterImage,
        );
        expect(drawn).toHaveLength(due.length < 3 ? 0 : due.length);
        for (const item of drawn) {
          expect(item.series.posterImage).toBeTruthy();
          expect(item.daysAway).toBeGreaterThanOrEqual(0);
          expect(item.daysAway).toBe(daysFrom(day, item.date));
        }
        const lead = due.find((item) => item.lead && item.series.backdropImage);
        expect(drawn.filter((item) => item.lead)).toHaveLength(
          lead && drawn.length > 0 ? 1 : 0,
        );
        const small = drawn.filter((item) => !item.lead);
        expect(drawn.slice(drawn.length - small.length)).toEqual(small);
        const days = small.map(({ date }) => date);
        expect(days).toEqual([...days].sort());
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
