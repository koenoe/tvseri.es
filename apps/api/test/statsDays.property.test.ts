import type {
  StatsDaily,
  StatsShows,
  StatsSpotlight,
  StatsSummary,
  StatsWeeklyItem,
  StatsYears,
} from '@tvseri.es/schemas';
import { dayKeyIn } from '@tvseri.es/utils';
import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';
import { getAllTimeStats } from '@/lib/stats/allTime';
import { invalidateAllTimeStats } from '@/lib/stats/cache';
import { getWatchedItemsForYear } from '@/lib/stats/data';
import { buildStatsCacheKey, getStatsInvalidationKeys } from '@/lib/stats/keys';
import { timeZoneForCountry } from '@/lib/stats/timeZone';
import { resetDedupe } from '@/utils/dedupe';

import { db } from './db';
import { onTmdb } from './fakeHttp';
import { fakeShow } from './fixtures/tmdb';
import { request } from './request';
import { seedUser, USER_ID } from './seed';
import { type StatsWatch, seedStatsWatched } from './statsWatched';

/**
 * The Stats routes over generated watch histories: every count of a year
 * counts the same local days, in the user's zone, and only dated regular
 * episodes. Each run starts from an empty table.
 */

const SEED = 20261130;
const HOUR = 3_600_000;

const json = async <T>(path: string): Promise<T> => {
  const response = await request(`/user/${USER_ID}/stats/${path}`);
  expect(response.status).toBe(200);
  return (await response.json()) as T;
};

const sum = (values: ReadonlyArray<number>) =>
  values.reduce((total, value) => total + value, 0);

/** Around New Year 2025/2026, where local years and UTC ones part */
const newYearIsh = fc.integer({
  max: Date.parse('2026-01-01T00:00:00Z') + 16 * HOUR,
  min: Date.parse('2025-12-31T00:00:00Z') - 16 * HOUR,
});
const anyTime2025 = fc.integer({
  max: Date.parse('2026-01-01T00:00:00Z'),
  min: Date.parse('2025-01-01T00:00:00Z'),
});

const history = fc.array(
  fc.record({
    at: fc.oneof(newYearIsh, anyTime2025),
    dateUnknown: fc.oneof(
      { arbitrary: fc.constant(undefined), weight: 5 },
      fc.constant(true as const),
    ),
    season: fc.oneof(
      { arbitrary: fc.integer({ max: 2, min: 1 }), weight: 5 },
      fc.constant(0),
    ),
    seriesId: fc.integer({ max: 3, min: 1 }),
  }),
  { maxLength: 12 },
);

const country = fc.constantFrom('US', 'NZ', 'GB', 'CL', 'JP');

/** The tables a DynamoDB command touches */
const tablesOf = (command: unknown) => {
  const input = (command as { input?: Record<string, unknown> }).input;
  return [
    input?.TableName,
    ...Object.keys((input?.RequestItems as object | undefined) ?? {}),
  ];
};

/** Steps into every DynamoDB call; restore the spy it returns */
const onDbSend = (
  step: (
    command: Parameters<typeof db.send>[0],
    send: typeof db.send,
  ) => Promise<unknown>,
) => {
  const send = db.send.bind(db);
  return vi
    .spyOn(db, 'send')
    .mockImplementation(async (command) => step(command, send));
};

const fresh = () => {
  db.reset();
  resetDedupe();
};

describe('a year in Stats, from any history', () => {
  it('counts the same dated regular episodes in the years list, the tiles, the heatmap, the weeks and the shows', async () => {
    await fc.assert(
      fc.asyncProperty(history, country, async (watches, code) => {
        fresh();
        seedUser({ country: code });
        seedStatsWatched(
          watches.map(
            ({ at, ...watch }, index): StatsWatch => ({
              ...watch,
              at: new Date(at).toISOString(),
              // One row per episode (the sort key is the episode)
              episode: index + 1,
            }),
          ),
        );
        const zone = timeZoneForCountry(code);
        const expected = (year: number) =>
          watches.filter(
            (watch) =>
              watch.season > 0 &&
              !watch.dateUnknown &&
              dayKeyIn(watch.at, zone).startsWith(`${year}-`),
          ).length;

        const years = await json<StatsYears>('years');
        for (const year of [2025, 2026]) {
          const summary = await json<StatsSummary>(`${year}/summary`);
          const daily = await json<StatsDaily>(`${year}/daily`);
          const weekly = await json<StatsWeeklyItem[]>(`${year}/weekly`);
          const { shows } = await json<StatsShows>(`${year}/shows`);
          expect({
            daily: sum(daily.days.map((day) => day.episodes)),
            shows: sum(shows.flatMap((show) => show.weeks)),
            summary: summary.current.episodeCount,
            weekly: sum(weekly.map((week) => week.episodes)),
            years: years.years.find((row) => row.year === year)?.episodes ?? 0,
          }).toEqual({
            daily: expected(year),
            shows: expected(year),
            summary: expected(year),
            weekly: expected(year),
            years: expected(year),
          });
        }
      }),
      { numRuns: 50, seed: SEED },
    );
  });

  it('writes only keys a mark clears, and never the watched items themselves', async () => {
    await fc.assert(
      fc.asyncProperty(history, country, async (watches, code) => {
        fresh();
        seedUser({ country: code });
        seedStatsWatched(
          watches.map(({ at, ...watch }, index) => ({
            ...watch,
            at: new Date(at).toISOString(),
            episode: index + 1,
          })),
        );
        for (const path of [
          'years',
          '2025/summary',
          '2025/daily',
          '2025/weekly',
          '2025/when',
          '2025/shows',
          '2025/new-or-back',
          '2025/finished',
          '2025/watched-series',
          '2025/providers',
        ]) {
          await json(path);
        }
        const clearable = new Set(
          [2024, 2025].flatMap((year) =>
            getStatsInvalidationKeys(USER_ID, year).map(
              (key) => `CACHE#${key}`,
            ),
          ),
        );
        for (const row of db.dump('Cache')) {
          if (String(row.pk).startsWith(`CACHE#stats:${USER_ID}`)) {
            expect(clearable).toContain(row.pk);
          }
        }
      }),
      { numRuns: 20, seed: SEED },
    );
  });
});

describe('the year read', () => {
  it('reads each zone’s own year, also when two zones ask at once', async () => {
    seedUser();
    // 22:00 on New Year's Eve in New York: 2026 in Tokyo
    seedStatsWatched([{ at: '2026-01-01T03:00:00Z', seriesId: 1 }]);
    const [newYork, tokyo] = await Promise.all([
      getWatchedItemsForYear(USER_ID, 2025, 'America/New_York'),
      getWatchedItemsForYear(USER_ID, 2025, 'Asia/Tokyo'),
    ]);
    expect([newYork.length, tokyo.length]).toEqual([1, 0]);
  });
});

describe('cached Stats', () => {
  const metricsKey = `CACHE#${buildStatsCacheKey(USER_ID, 2025, 'metrics')}`;
  const cachedMetrics = (value: Record<string, unknown>) => ({
    pk: metricsKey,
    value: JSON.stringify({
      avgPerDay: 9,
      episodeCount: 99,
      longestStreak: 9,
      seriesCount: 9,
      totalRuntime: 999,
      ...value,
    }),
  });

  it('serves cached tiles only when counted in the user’s zone and with runtimes', async () => {
    for (const [stored, reused] of [
      [{ timeZone: 'America/New_York' }, true],
      [{ timeZone: 'UTC' }, false],
      [{ timeZone: 'America/New_York', totalRuntime: 0 }, false],
    ] as const) {
      fresh();
      seedUser({ country: 'US' });
      seedStatsWatched([{ at: '2025-06-01T20:00:00Z', seriesId: 1 }]);
      db.seed('Cache', [cachedMetrics(stored)]);
      const summary = await json<StatsSummary>('2025/summary');
      expect(summary.current.episodeCount).toBe(reused ? 99 : 1);
    }
  });

  it('counts the heatmap again when the cached one names another zone', async () => {
    seedUser({ country: 'US' });
    seedStatsWatched([{ at: '2025-06-01T20:00:00Z', seriesId: 1 }]);
    db.seed('Cache', [
      {
        pk: `CACHE#${buildStatsCacheKey(USER_ID, 2025, 'daily')}`,
        value: JSON.stringify({ days: [], timeZone: 'UTC' }),
      },
    ]);
    const daily = await json<StatsDaily>('2025/daily');
    expect(daily.timeZone).toBe('America/New_York');
    expect(daily.days).toHaveLength(1);
  });

  it('counts the years list again when the cached one names another zone', async () => {
    // 22:00 on New Year's Eve in New York: 2026 in UTC, 2025 for this user
    seedUser({ country: 'US' });
    seedStatsWatched([{ at: '2026-01-01T03:00:00Z', seriesId: 1 }]);
    db.seed('Cache', [
      {
        pk: `CACHE#${buildStatsCacheKey(USER_ID, 0, 'all-time')}`,
        value: JSON.stringify({
          firstWatch: [[1, Date.parse('2026-01-01T03:00:00Z')]],
          timeZone: 'UTC',
          undated: 0,
          years: [{ episodes: 1, year: 2026 }],
        }),
      },
    ]);
    const { timeZone, years } = await json<StatsYears>('years');
    expect(timeZone).toBe('America/New_York');
    expect(years.map(({ episodes, year }) => [year, episodes])).toEqual([
      [2025, 1],
    ]);
  });

  it('never stores an all-time answer read before a mark cleared it', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    seedUser();
    seedStatsWatched([{ at: '2025-06-01T20:00:00Z', seriesId: 1 }]);
    const key = `CACHE#${buildStatsCacheKey(USER_ID, 0, 'all-time')}`;
    const stored = () =>
      db.dump('Cache').find((row) => row.pk === key)?.value ?? null;

    // A read starts; while it reads the watches, a mark clears the years
    vi.setSystemTime(Date.parse('2025-06-02T00:00:00Z'));
    let marked = false;
    const spy = onDbSend(async (command, send) => {
      if (!marked && !tablesOf(command).includes('Cache')) {
        marked = true;
        vi.setSystemTime(Date.now() + 1000);
        await invalidateAllTimeStats([USER_ID]);
        vi.setSystemTime(Date.now() + 1000);
      }
      return send(command);
    });
    try {
      await getAllTimeStats(USER_ID, 'UTC');
    } finally {
      spy.mockRestore();
    }
    expect(marked).toBe(true);
    expect(stored()).toBeNull();

    // A read that starts after the mark stores its answer
    vi.setSystemTime(Date.now() + 1000);
    await getAllTimeStats(USER_ID, 'UTC');
    expect(stored()).not.toBeNull();
  });

  it('answers when every Cache-table call fails', async () => {
    seedUser({ country: 'US' });
    seedStatsWatched([{ at: '2025-06-01T20:00:00Z', seriesId: 1 }]);
    const spy = onDbSend((command, send) => {
      if (tablesOf(command).includes('Cache')) {
        throw Object.assign(new Error('throttled'), {
          name: 'ThrottlingException',
        });
      }
      return send(command);
    });
    try {
      for (const path of ['years', '2025/summary', '2025/daily', '2025/when']) {
        expect((await request(`/user/${USER_ID}/stats/${path}`)).status).toBe(
          200,
        );
      }
    } finally {
      spy.mockRestore();
    }
  });

  it('never caches genres built from a TMDB fan-out that partly failed', async () => {
    seedUser({ country: 'US' });
    const ids = Array.from({ length: 12 }, (_, index) => index + 1);
    seedStatsWatched(
      ids.map((seriesId) => ({ at: '2025-06-01T20:00:00Z', seriesId })),
    );
    for (const id of ids.slice(1)) {
      fakeShow({ id, seasons: [{ airDate: '2020-01-01', episodes: 10 }] });
    }
    // One show of twelve: under any share a tolerant fan-out lets through
    onTmdb('/tv/1', { status_message: 'down' }, { status: 500 });
    await request(`/user/${USER_ID}/stats/2025/genres`);
    const key = `CACHE#${buildStatsCacheKey(USER_ID, 2025, 'genres')}`;
    expect(db.dump('Cache').some((row) => row.pk === key)).toBe(false);
  });
});

describe('the spotlight', () => {
  it('gives the year’s first and last watch their show’s artwork', async () => {
    seedUser({ country: 'US' });
    seedStatsWatched([
      { at: '2025-06-01T20:00:00Z', seriesId: 1 },
      { at: '2025-06-02T20:00:00Z', episode: 2, seriesId: 1 },
    ]);
    fakeShow({
      extra: { backdrop_path: '/backdrop-1.jpg' },
      id: 1,
      seasons: [{ airDate: '2020-01-01', episodes: 10 }],
    });
    // The title art is only on TMDB's images call, made for artwork
    onTmdb('/tv/1/images', {
      backdrops: [],
      logos: [{ file_path: '/logo-1.png', iso_639_1: 'en', vote_average: 5 }],
      posters: [],
    });
    const spotlight = await json<StatsSpotlight>('2025/spotlight');
    for (const end of [spotlight.first, spotlight.last]) {
      expect(end?.tvSeries.titleTreatmentImage).toContain('/logo-1.png');
    }
  });
});
