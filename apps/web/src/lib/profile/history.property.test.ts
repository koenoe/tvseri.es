import { WATCH_SOURCES } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { jumpRange, monthRange } from './diary';
import { monthKeyArb, zoneArb } from './diary.arbitraries';
import {
  loadCameFrom,
  loadHistoryStart,
  loadJumpWeek,
  loadNewerMonth,
} from './history';

/**
 * History's loaders over any zone, month, source, viewer and failure
 * (History invariants history-2, -10, -13, -19, -20 and -31).
 */

fc.configureGlobal({ numRuns: 60, seed: 20261130 });

/** The reads one Newer month takes at most (history.ts: MONTH_READS) */
const MONTH_READS = 10;

const loadHistoryPage = vi.fn();
const getYears = vi.fn();
const getCachedYears = vi.fn();
const getDaily = vi.fn();
const getStatsTimeZone = vi.fn();
const getSources = vi.fn();

// an async wrapper: Vitest observes the promises a mock returns (settledResults),
// which would hide a rejection nobody else handles (history-19)
vi.mock('@/lib/profile/pages', () => ({
  loadHistoryPage: async (...args: unknown[]) => loadHistoryPage(...args),
}));
vi.mock('@/lib/stats/timeZone', () => ({
  getStatsTimeZone: (...args: unknown[]) => getStatsTimeZone(...args),
}));
vi.mock('@/lib/stats/loaders', () => ({
  getDaily: (...args: unknown[]) => getDaily(...args),
}));
vi.mock('@/lib/stats/getYears', () => ({
  getYears: (...args: unknown[]) => getCachedYears(...args),
}));
vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/client')>()),
  apiFetch: (path: string, options: unknown) =>
    path === '/user/:id/stats/years'
      ? getYears(options)
      : path === '/user/:id/watched/sources'
        ? getSources(options)
        : Promise.reject(new Error(`unexpected ${path}`)),
}));

const NOW = Date.parse('2026-11-12T09:00:00Z');
const PAGE = { items: [], nextCursor: null };
const yearsAnswer = (episodes: number) => ({
  undated: 0,
  years: [
    {
      episodes,
      months: Array.from({ length: 12 }, (_, month) => ({
        episodes: month === 2 ? episodes : 0,
        minutes: 0,
      })),
      year: 2024,
    },
  ],
});

const readArb = fc.record({
  accessToken: fc.constant('token'),
  openImport: fc.option(fc.uuid(), { nil: undefined }),
  userId: fc.constant('u1'),
});
const fromArb = fc.option(fc.constantFrom(...WATCH_SOURCES), { nil: null });
const monthArb = fc.option(monthKeyArb, { nil: null });

/** Every mock answers; the zone is `zone` */
const answerAll = (zone: string) => {
  loadHistoryPage.mockReset().mockResolvedValue(PAGE);
  getYears.mockReset().mockResolvedValue(yearsAnswer(4));
  getCachedYears.mockReset().mockResolvedValue(yearsAnswer(3));
  getDaily.mockReset().mockResolvedValue({ days: [] });
  getStatsTimeZone.mockReset().mockResolvedValue(zone);
  getSources.mockReset();
};

type PageRead = Readonly<{
  cursor?: string | null;
  endDate?: string;
  from?: string;
  openImport?: string | null;
  startDate?: string;
}>;
const pageReads = () =>
  loadHistoryPage.mock.calls.map(([read]) => read as PageRead);

describe('history-2, -10, -13: one zone, one open import, fresh years', () => {
  it('loadHistoryStart bounds a jump in the zone it hands the diary, passes the open import on every read, and gives the per-request years', async () => {
    await fc.assert(
      fc.asyncProperty(
        readArb,
        monthArb,
        fc.boolean(),
        fromArb,
        zoneArb,
        async (read, month, owner, from, zone) => {
          answerAll(zone);
          const start = await loadHistoryStart(read, month, owner, NOW, from);
          expect(start.timeZone).toBe(zone);
          expect(start.years).toEqual(yearsAnswer(4));
          for (const page of pageReads()) {
            expect(page.openImport ?? null).toBe(read.openImport ?? null);
            if (page.startDate !== undefined) {
              expect(month).not.toBeNull();
              expect({
                endDate: page.endDate,
                startDate: page.startDate,
              }).toEqual(jumpRange(month as string, zone));
            }
          }
        },
      ),
    );
  });

  it('loadNewerMonth reads the whole month in the same zone, with the same open import and source', async () => {
    await fc.assert(
      fc.asyncProperty(
        readArb,
        monthKeyArb,
        fromArb,
        zoneArb,
        // how many pages of 100 the month takes (it stops at 10 reads)
        fc.integer({ max: 13, min: 1 }),
        async (read, month, from, zone, pages) => {
          answerAll(zone);
          for (let index = 0; index < pages; index++) {
            loadHistoryPage.mockResolvedValueOnce({
              items: [`${index}a`, `${index}b`],
              nextCursor: index < pages - 1 ? `c${index + 1}` : null,
            });
          }
          const answer = await loadNewerMonth(read, month, from ?? undefined);
          const reads = Math.min(pages, MONTH_READS);
          expect(pageReads().map((page) => page.cursor)).toEqual(
            Array.from({ length: reads }, (_, index) =>
              index === 0 ? null : `c${index}`,
            ),
          );
          expect(answer.items).toEqual(
            Array.from({ length: reads }, (_, index) => [
              `${index}a`,
              `${index}b`,
            ]).flat(),
          );
          expect(answer.nextCursor).toBeNull();
          for (const page of pageReads()) {
            expect(page.openImport ?? null).toBe(read.openImport ?? null);
            expect(page.from).toBe(from ?? undefined);
            expect({
              endDate: page.endDate,
              startDate: page.startDate,
            }).toEqual(monthRange(month, zone));
          }
        },
      ),
    );
  });
});

describe('history-19: every early read is handled', () => {
  const unhandled: unknown[] = [];
  const collect = (reason: unknown) => unhandled.push(reason);
  beforeAll(() => {
    process.on('unhandledRejection', collect);
  });
  afterAll(() => {
    process.off('unhandledRejection', collect);
  });

  const outcomeArb = fc.boolean();

  it('whatever fails, no rejection is left unobserved', async () => {
    await fc.assert(
      fc.asyncProperty(
        readArb,
        monthArb,
        fc.boolean(),
        fromArb,
        fc.record({
          page: outcomeArb,
          years: outcomeArb,
          zone: outcomeArb,
        }),
        fc.boolean(),
        async (read, month, owner, from, fails, jumpWeek) => {
          answerAll('Europe/London');
          if (fails.zone) {
            getStatsTimeZone.mockRejectedValue(new Error('zone'));
          }
          if (fails.years) {
            getYears.mockRejectedValue(new Error('years'));
          }
          if (fails.page) {
            loadHistoryPage.mockRejectedValue(new Error('page'));
          }
          unhandled.length = 0;
          await (jumpWeek
            ? loadJumpWeek(read, NOW)
            : loadHistoryStart(read, month, owner, NOW, from)
          ).catch(() => undefined);
          // Node reports an unobserved rejection after the microtasks drain
          await new Promise((resolve) => setTimeout(resolve, 0));
          expect(unhandled).toEqual([]);
        },
      ),
      { numRuns: 80 },
    );
  });
});

describe('history-20: a read that is started gets used', () => {
  /** The newest page: no range, no source (the diary's first page or This week's) */
  const isNewestPage = (page: PageRead) =>
    page.startDate === undefined && page.from === undefined;

  it('loadHistoryStart reads the newest page only for the first page (no month, no source) or the owner’s This week', async () => {
    await fc.assert(
      fc.asyncProperty(
        readArb,
        monthArb,
        fc.boolean(),
        fromArb,
        async (read, month, owner, from) => {
          answerAll('UTC');
          await loadHistoryStart(read, month, owner, NOW, from);
          const usesNewest = (!month && !from) || owner;
          expect(pageReads().some(isNewestPage)).toBe(usesNewest);
        },
      ),
    );
  });

  it('counterexample: Newer’s month reads ask the API for nearest watches it drops', async () => {
    answerAll('UTC');
    loadHistoryPage.mockResolvedValue({ ...PAGE, newer: Date.UTC(2024, 5) });
    const page = await loadNewerMonth(
      { accessToken: 'token', userId: 'u1' },
      '2024-03',
      'plex',
    );
    // the read is a filtered range's first page: the API scans for `newer`
    // and `older` (history-26)
    expect(pageReads()[0]).toMatchObject({
      cursor: null,
      endDate: monthRange('2024-03').endDate,
      from: 'plex',
      startDate: monthRange('2024-03').startDate,
    });
    expect(page).not.toHaveProperty('newer');
  });
});

describe('history-31: the ?from= state', () => {
  const countsArb = fc.record({
    sources: fc.record(
      Object.fromEntries(
        WATCH_SOURCES.map((source) => [
          source,
          fc.oneof(fc.constant(0), fc.nat({ max: 50 })),
        ]),
      ) as Record<(typeof WATCH_SOURCES)[number], fc.Arbitrary<number>>,
    ),
    unknown: fc.nat({ max: 50 }),
  });
  const answerArb = fc.oneof(
    countsArb,
    fc.constant(null),
    fc.constant({ unavailable: true as const }),
  );

  it('keeps the source only while the counts were read, with that source’s count', async () => {
    await fc.assert(
      fc.asyncProperty(answerArb, fromArb, async (answer, asked) => {
        getSources.mockReset();
        if ('unavailable' in (answer ?? {})) {
          const { ApiError } = await import('@/lib/api/client');
          getSources.mockRejectedValue(new ApiError(503));
        } else {
          getSources.mockResolvedValue(answer);
        }
        const shown = await loadCameFrom(
          { accessToken: 'token', userId: 'u1' },
          asked,
        );
        const read = answer !== null && !('unavailable' in answer);
        expect(shown.from).toBe(read ? asked : null);
        expect(shown.total?.count ?? null).toBe(
          read && asked
            ? (answer as { sources: Record<string, number> }).sources[asked]
            : null,
        );
      }),
    );
  });

  it('counterexample: the source stays with no list to clear it from (fewer than two sources)', async () => {
    getSources.mockReset().mockResolvedValue({
      sources: Object.fromEntries(
        WATCH_SOURCES.map((source) => [source, source === 'plex' ? 4 : 0]),
      ),
      unknown: 0,
    });
    const shown = await loadCameFrom(
      { accessToken: 'token', userId: 'u1' },
      'plex',
    );
    expect(shown.list).toBeNull();
    expect(shown.from).toBe('plex');
  });
});

describe('history-16: Newer under ?from=', () => {
  const aprilToJune = {
    undated: 0,
    years: [
      {
        episodes: 3,
        months: Array.from({ length: 12 }, (_, month) => ({
          episodes: month >= 3 && month <= 5 ? 1 : 0,
          minutes: 0,
        })),
        year: 2024,
      },
    ],
  };

  it('reads on to the month of the source’s nearest newer watch, so the months above stay reachable', async () => {
    answerAll('UTC');
    getYears.mockResolvedValue(aprilToJune);
    // Newer named April (the index counts every source), but April holds no
    // Plex watch: its empty answer names the nearest one, in May
    loadHistoryPage
      .mockResolvedValueOnce({ ...PAGE, newer: Date.UTC(2024, 4, 9) })
      .mockResolvedValueOnce({ items: ['may'], nextCursor: null });
    const page = await loadNewerMonth(
      { accessToken: 'token', userId: 'u1' },
      '2024-04',
      'plex',
    );
    expect(pageReads()[1]).toMatchObject({
      from: 'plex',
      ...monthRange('2024-05'),
    });
    expect(page).toEqual({
      items: ['may'],
      nextCursor: null,
      prevCursor: '2024-06',
    });
  });

  it('ends Newer only when the source has nothing newer', async () => {
    answerAll('UTC');
    getYears.mockResolvedValue(aprilToJune);
    loadHistoryPage.mockResolvedValue({ ...PAGE, newer: null });
    const page = await loadNewerMonth(
      { accessToken: 'token', userId: 'u1' },
      '2024-04',
      'plex',
    );
    expect(page).toEqual({ items: [], nextCursor: null, prevCursor: null });
    expect(loadHistoryPage).toHaveBeenCalledTimes(1);
  });
});
