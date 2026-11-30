import { MIN_WATCHED_AT, type StatsYears } from '@tvseri.es/schemas';
import { DAY_MS, dayKeyIn, zonedParts } from '@tvseri.es/utils';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { MONTH_NAMES } from '@/lib/format/months';

import {
  buildDiary,
  jumpRange,
  type MonthKey,
  monthIndex,
  monthRange,
  monthTitle,
  newerMonth,
  openingMonth,
  parseMonthKey,
  thisWeek,
  thisWeekFromPage,
  weekYears,
} from './diary';
import {
  diaryItemArb,
  HOUR,
  instantArb,
  monthKeyArb,
  nearMonthStartArb,
  storedItemsArb,
  yearsOf,
  zoneArb,
} from './diary.arbitraries';
import type { DiaryItem } from './views';

/**
 * Properties of the diary's ranges, months, Jump to's index and This week
 * (the History invariants history-1 to -4 and -14 to -18).
 */

fc.configureGlobal({ numRuns: 200, seed: 20261130 });

const nextKey = (key: MonthKey): MonthKey => {
  const [year = 0, month = 0] = key.split('-').map(Number);
  return month === 12
    ? `${year + 1}-01`
    : `${year}-${String(month + 1).padStart(2, '0')}`;
};

describe('history-1: every instant falls in its own month’s range', () => {
  it('the local month of an instant holds it, DST and odd offsets included', () => {
    fc.assert(
      fc.property(
        fc.oneof(nearMonthStartArb, instantArb),
        zoneArb,
        (at, zone) => {
          const key = dayKeyIn(at, zone).slice(0, 7);
          const { endDate, startDate } = monthRange(key, zone);
          expect(Date.parse(startDate)).toBeLessThanOrEqual(at);
          expect(Date.parse(endDate)).toBeGreaterThanOrEqual(at);
        },
      ),
      { numRuns: 1000 },
    );
  });

  it('consecutive months tile: no gap, no overlap', () => {
    fc.assert(
      fc.property(monthKeyArb, zoneArb, (key, zone) => {
        const month = monthRange(key, zone);
        const next = monthRange(nextKey(key), zone);
        expect(Date.parse(month.endDate) + 1).toBe(Date.parse(next.startDate));
        // the range starts on the 1st, local midnight or the day's first moment
        expect(dayKeyIn(Date.parse(month.startDate), zone)).toBe(`${key}-01`);
        expect(dayKeyIn(Date.parse(month.startDate) - 1, zone)).not.toBe(
          `${key}-01`,
        );
      }),
      { numRuns: 500 },
    );
  });
});

describe('history-2: one zone per view', () => {
  const sorted = (items: ReadonlyArray<DiaryItem>) =>
    [...items].sort((a, b) => b.watchedAt - a.watchedAt);

  it('a jump’s items group into months up to the jumped one; a month’s read into exactly it', () => {
    fc.assert(
      fc.property(
        storedItemsArb({ base: Date.UTC(2024, 1, 20), spanDays: 50 }),
        fc.constantFrom('2024-02', '2024-03', '2024-04'),
        zoneArb,
        (items, month, zone) => {
          const jump = jumpRange(month, zone);
          const within = monthRange(month, zone);
          const inRange = (
            range: Readonly<{ startDate: string; endDate: string }>,
          ) =>
            sorted(items).filter(
              (item) =>
                item.watchedAt >= Date.parse(range.startDate) &&
                item.watchedAt <= Date.parse(range.endDate),
            );
          const jumped = buildDiary(inRange(jump), undefined, zone);
          const read = buildDiary(inRange(within), undefined, zone);
          expect(jumped.every((each) => each.key <= month)).toBe(true);
          expect(read.every((each) => each.key === month)).toBe(true);
        },
      ),
    );
  });
});

describe('history-3: a jump reads from the API’s lowest watchedAt', () => {
  it('starts at MIN_WATCHED_AT, so the API never looks for `older` on a jump', () => {
    fc.assert(
      fc.property(monthKeyArb, zoneArb, (key, zone) => {
        expect(Date.parse(jumpRange(key, zone).startDate)).toBe(MIN_WATCHED_AT);
        // the API looks before a range only when it starts after the lowest
        expect(
          Date.parse(jumpRange(key, zone).startDate) > MIN_WATCHED_AT,
        ).toBe(false);
      }),
      { numRuns: 50 },
    );
  });
});

describe('history-4: ?month= parses to itself or nothing', () => {
  const nearKey = fc
    .tuple(
      fc.integer({ max: 2100, min: 1990 }),
      fc.integer({ max: 13, min: 0 }),
      fc.constantFrom('', ' ', '-01', 'x'),
    )
    .map(
      ([year, month, tail]) =>
        `${year}-${String(month).padStart(2, '0')}${tail}`,
    );
  const value = fc.oneof(
    monthKeyArb,
    nearKey,
    fc.string({ maxLength: 10 }),
    fc.constant(null),
    fc.constant(undefined),
  );

  it('returns null or the value itself, and is idempotent', () => {
    fc.assert(
      fc.property(value, (input) => {
        const parsed = parseMonthKey(input);
        expect(parsed === null || parsed === input).toBe(true);
        expect(parseMonthKey(parsed)).toBe(parsed);
      }),
      { numRuns: 500 },
    );
  });

  it('a key it accepts names its month and round-trips through its range', () => {
    fc.assert(
      fc.property(value, (input) => {
        const key = parseMonthKey(input);
        if (key === null) {
          return;
        }
        const year = Number(key.slice(0, 4));
        const month = Number(key.slice(5, 7));
        expect(year).toBeGreaterThanOrEqual(2000);
        expect(monthTitle(key)).toBe(`${MONTH_NAMES[month - 1]} ${year}`);
        expect(monthRange(key).startDate.slice(0, 7)).toBe(key);
      }),
      { numRuns: 500 },
    );
  });
});

/** Years as /stats/years sends them: newest first, specials only in the year's total */
const yearsArb = fc
  .uniqueArray(fc.integer({ max: 2025, min: 2000 }), { maxLength: 5 })
  .chain((years) =>
    fc.tuple(
      ...[...years]
        .sort((a, b) => b - a)
        .map((year) =>
          fc.record({
            episodes: fc.integer({ max: 50, min: 0 }),
            months: fc.array(
              fc.record({
                episodes: fc.oneof(
                  fc.constant(0),
                  fc.integer({ max: 20, min: 1 }),
                ),
                minutes: fc.integer({ max: 900, min: 0 }),
              }),
              { maxLength: 12, minLength: 12 },
            ),
            year: fc.constant(year),
          }),
        ),
    ),
  )
  .map((years) =>
    years.map((year) => ({
      ...year,
      // a year counts every dated episode: at least its months' regular ones
      episodes:
        year.episodes +
        year.months.reduce((sum, month) => sum + month.episodes, 0),
    })),
  );

/** Every month key with regular episodes in the years */
const keysWithEpisodes = (years: StatsYears['years']) =>
  years.flatMap((year) =>
    (year.months ?? []).flatMap((month, index) =>
      month.episodes > 0
        ? [`${year.year}-${String(index + 1).padStart(2, '0')}`]
        : [],
    ),
  );

describe('history-14: the month index', () => {
  it('keeps years and months with episodes, newest month first, years in input order', () => {
    fc.assert(
      fc.property(yearsArb, (years) => {
        const index = monthIndex(years);
        expect(index.map((year) => year.year)).toEqual(
          years.filter((year) => year.episodes > 0).map((year) => year.year),
        );
        for (const year of index) {
          expect(year.months.every((month) => month.episodes > 0)).toBe(true);
          const keys = year.months.map((month) => month.key);
          expect(keys).toEqual([...keys].sort().reverse());
        }
        expect(
          index.flatMap((year) => year.months.map((month) => month.key)).sort(),
        ).toEqual(keysWithEpisodes(years).sort());
      }),
    );
  });

  it('openingMonth is the newest month with episodes up to the jump', () => {
    fc.assert(
      fc.property(
        yearsArb.filter((years) =>
          // a year with only specials has no months to open at: see history-15
          years.every(
            (year) =>
              year.episodes === 0 ||
              year.months.some((month) => month.episodes > 0),
          ),
        ),
        fc.option(monthKeyArb, { nil: null }),
        (years, from) => {
          const candidates = keysWithEpisodes(years)
            .filter((key) => from === null || key <= from)
            .sort();
          expect(openingMonth(monthIndex(years), from)).toBe(
            candidates.at(-1) ?? null,
          );
        },
      ),
    );
  });
});

describe('history-15: the opening month is the diary’s first month', () => {
  /** The first page a jump to `month` (or the newest) renders, as the API reads it */
  const firstPage = (
    items: ReadonlyArray<DiaryItem>,
    month: MonthKey | null,
    zone: string,
  ) => {
    const end = month ? Date.parse(jumpRange(month, zone).endDate) : Infinity;
    return [...items]
      .filter((item) => item.watchedAt <= end)
      .sort((a, b) => b.watchedAt - a.watchedAt)
      .slice(0, 100);
  };

  it('matches for regular episodes, after a jump or from the newest', () => {
    fc.assert(
      fc.property(
        storedItemsArb({ spanDays: 400, specials: false }, 30),
        fc.option(fc.constantFrom('2024-03', '2024-07', '2025-01'), {
          nil: null,
        }),
        zoneArb,
        (items, month, zone) => {
          const years = yearsOf(items, zone);
          const diary = buildDiary(firstPage(items, month, zone), years, zone);
          expect(openingMonth(monthIndex(years), month)).toBe(
            diary[0]?.key ?? null,
          );
        },
      ),
    );
  });

  it('counterexample: a month with only specials is the diary’s first, not the index’s', () => {
    const special: DiaryItem = {
      episodeNumber: 1,
      episodeTitle: '',
      runtime: 30,
      seasonNumber: 0,
      seriesId: 1,
      slug: 'show-1',
      title: 'Show 1',
      watchedAt: Date.UTC(2024, 4, 10),
    };
    const regular: DiaryItem = {
      ...special,
      seasonNumber: 1,
      watchedAt: Date.UTC(2024, 2, 10),
    };
    const items = [special, regular];
    const years = yearsOf(items, 'UTC');
    const diary = buildDiary(firstPage(items, null, 'UTC'), years, 'UTC');
    expect(diary[0]?.key).toBe('2024-05');
    expect(openingMonth(monthIndex(years), null)).toBe('2024-03');
  });

  it('counterexample: a newer year with only specials leaves Jump to without an opening month', () => {
    const special: DiaryItem = {
      episodeNumber: 1,
      episodeTitle: '',
      runtime: 30,
      seasonNumber: 0,
      seriesId: 1,
      slug: 'show-1',
      title: 'Show 1',
      watchedAt: Date.UTC(2025, 0, 10),
    };
    const items = [
      special,
      { ...special, seasonNumber: 1, watchedAt: Date.UTC(2024, 2, 10) },
    ];
    const years = yearsOf(items, 'UTC');
    expect(
      buildDiary(firstPage(items, null, 'UTC'), years, 'UTC')[0]?.key,
    ).toBe('2025-01');
    expect(openingMonth(monthIndex(years), null)).toBeNull();
  });
});

describe('history-16: Newer', () => {
  it('names the smallest newer month in the index, else null', () => {
    fc.assert(
      fc.property(yearsArb, monthKeyArb, (years, key) => {
        const newer = keysWithEpisodes(years)
          .filter((candidate) => candidate > key)
          .sort()[0];
        expect(newerMonth(key, monthIndex(years))?.key ?? null).toBe(
          newer ?? null,
        );
      }),
    );
  });

  it('following it from any month reaches every newer month with episodes', () => {
    fc.assert(
      fc.property(yearsArb, monthKeyArb, (years, start) => {
        const index = monthIndex(years);
        const reached: MonthKey[] = [];
        let at = newerMonth(start, index);
        while (at) {
          reached.push(at.key);
          at = newerMonth(at.key, index);
        }
        expect(reached).toEqual(
          keysWithEpisodes(years)
            .filter((key) => key > start)
            .sort(),
        );
      }),
    );
  });
});

/** The daily counts the API keeps: regular episodes per local day */
const dailyCountsOf = (items: ReadonlyArray<DiaryItem>, zone: string) => {
  const perDay = new Map<string, number>();
  for (const item of items) {
    if (item.seasonNumber > 0) {
      const day = dayKeyIn(item.watchedAt, zone);
      perDay.set(day, (perDay.get(day) ?? 0) + 1);
    }
  }
  return [...perDay].map(([date, episodes]) => ({ date, episodes }));
};

describe('history-17: This week from the page matches the daily counts', () => {
  it('whenever the page can tell, it tells the same', () => {
    // a Monday: the generator crowds its first days, so pages end on a Monday
    const base = Date.UTC(2025, 2, 17);
    fc.assert(
      fc.property(
        fc
          .array(diaryItemArb({ base, spanDays: 21 }), {
            maxLength: 40,
            size: 'medium',
          })
          .chain((history) =>
            fc.tuple(fc.constant(history), fc.nat({ max: history.length })),
          ),
        fc.integer({ max: 24 * 24 * HOUR, min: 0 }),
        zoneArb,
        ([history, size], offset, zone) => {
          const now = base + offset;
          const newest = [...history].sort((a, b) => b.watchedAt - a.watchedAt);
          const page = newest.slice(0, size);
          const fromPage = thisWeekFromPage(
            page,
            page.length < newest.length,
            now,
            zone,
          );
          if (fromPage) {
            expect(fromPage).toEqual(
              thisWeek(dailyCountsOf(newest, zone), now, zone),
            );
          }
        },
      ),
      { numRuns: 300 },
    );
  });
});

describe('history-18: the week is Monday to Sunday in the owner’s zone', () => {
  /** The local Monday of `now`, from Intl’s weekday (not Date arithmetic on the key) */
  const localMonday = (now: number, zone: string) => {
    const today = Date.parse(`${dayKeyIn(now, zone)}T00:00:00.000Z`);
    return today - zonedParts(now, zone).weekday * DAY_MS;
  };
  const dateOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);

  it('counts a day exactly when it is in the local Monday–Sunday', () => {
    fc.assert(
      fc.property(
        fc.oneof(nearMonthStartArb, instantArb),
        fc.integer({ max: 9, min: -9 }),
        zoneArb,
        (now, shift, zone) => {
          const monday = localMonday(now, zone);
          const day = dateOf(
            Date.parse(`${dayKeyIn(now, zone)}T00:00:00.000Z`) + shift * DAY_MS,
          );
          const inWeek =
            day >= dateOf(monday) && day <= dateOf(monday + 6 * DAY_MS);
          expect(
            thisWeek([{ date: day, episodes: 1 }], now, zone).episodes,
          ).toBe(inWeek ? 1 : 0);
        },
      ),
      { numRuns: 500 },
    );
  });

  it('reads the local year, and the Monday’s too when it differs', () => {
    fc.assert(
      fc.property(
        fc.oneof(nearMonthStartArb, instantArb),
        zoneArb,
        (now, zone) => {
          const year = Number(dayKeyIn(now, zone).slice(0, 4));
          const mondayYear = new Date(localMonday(now, zone)).getUTCFullYear();
          expect(weekYears(now, zone)).toEqual(
            mondayYear === year ? [year] : [year, mondayYear],
          );
        },
      ),
      { numRuns: 500 },
    );
  });
});
