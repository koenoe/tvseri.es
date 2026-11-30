import { MIN_WATCHED_AT, type StatsYears } from '@tvseri.es/schemas';
import { DAY_MS, dayKeyIn, formatRuntime, zonedParts } from '@tvseri.es/utils';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { MONTH_NAMES } from '@/lib/format/months';

import {
  buildDiary,
  createDiary,
  type DiaryMonth,
  type DiaryRow,
  jumpRange,
  type MonthKey,
  monthIndex,
  monthLine,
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
  EDGE_ZONES,
  FIRST_YEAR,
  HOUR,
  identityOf,
  instantArb,
  LAST_YEAR,
  monthKeyArb,
  nearMonthStartArb,
  storedItemsArb,
  uniqueItems,
  yearsOf,
  zoneArb,
} from './diary.arbitraries';
import type { DiaryItem } from './views';

/**
 * Properties of the History diary (invariants history-1 to -9 and -11 to
 * -18): its ranges and months, the grouping (dedupe, keys, order, row
 * aggregates, tags), `createDiary`'s incremental build against
 * `buildDiary`, Jump to's index and This week.
 */

fc.configureGlobal({ numRuns: 200, seed: 20261130 });

type Years = StatsYears['years'];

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
          // the hour before a month whose midnight is skipped (known, below)
          const { endDate, startDate } = monthRange(key, zone);
          expect(Date.parse(startDate)).toBeLessThanOrEqual(at);
          expect(Date.parse(endDate)).toBeGreaterThanOrEqual(at);
        },
      ),
      { numRuns: 1000 },
    );
  });

  it('every month in every edge zone tiles and starts on its 1st, midnight skipped or not', () => {
    const misses: string[] = [];
    for (const zone of EDGE_ZONES) {
      for (let year = FIRST_YEAR; year <= LAST_YEAR; year++) {
        for (let month = 1; month <= 12; month++) {
          const key: MonthKey = `${year}-${String(month).padStart(2, '0')}`;
          const range = monthRange(key, zone);
          const next = monthRange(nextKey(key), zone);
          expect(Date.parse(range.endDate) + 1).toBe(
            Date.parse(next.startDate),
          );
          // the range starts on the 1st, local midnight or the day's first moment
          const start = Date.parse(range.startDate);
          if (
            dayKeyIn(start, zone) !== `${key}-01` ||
            dayKeyIn(start - 1, zone) === `${key}-01`
          ) {
            misses.push(`${zone} ${key}`);
          }
        }
      }
    }
    // startOfDayIn is exact where the clocks change at midnight (b64a977c8)
    expect(misses).toEqual([]);
  });

  it('where midnight is skipped, the month starts at the 1st’s first moment', () => {
    const { startDate } = monthRange('2000-10', 'America/Asuncion');
    // 1 October 2000 has no 00:00 there: the day starts at 01:00 (UTC−3)
    expect(startDate).toBe('2000-10-01T04:00:00.000Z');
    expect(dayKeyIn(Date.parse(startDate), 'America/Asuncion')).toBe(
      '2000-10-01',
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

  it('takes every month from January 2000 on, and none before it', () => {
    fc.assert(
      fc.property(
        fc.integer({ max: 2100, min: 1990 }),
        fc.integer({ max: 12, min: 1 }),
        (year, month) => {
          const key = `${year}-${String(month).padStart(2, '0')}`;
          expect(parseMonthKey(key)).toBe(year >= 2000 ? key : null);
        },
      ),
    );
    expect(parseMonthKey('2000-01')).toBe('2000-01');
    expect(parseMonthKey('1999-12')).toBeNull();
  });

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

const itemsArb = fc.array(diaryItemArb(), { maxLength: 40, size: 'medium' });
const rowsOf = (months: ReadonlyArray<DiaryMonth>) =>
  months.flatMap((month) => month.days.flatMap((day) => day.rows));
/** `season:episode:watchedAt` → watchedAt */
const watchedAtOf = (episodeKey: string) => Number(episodeKey.split(':')[2]);
/** Each row with the items it was built from (by its key) */
const itemsByRow = (items: ReadonlyArray<DiaryItem>, zone: string) => {
  const rows = new Map<string, DiaryItem[]>();
  for (const item of uniqueItems(items)) {
    const key = `${dayKeyIn(item.watchedAt, zone)}:${item.seriesId}`;
    rows.set(key, [...(rows.get(key) ?? []), item]);
  }
  return rows;
};
const pad = (n: number) => String(n).padStart(2, '0');
const code = (season: number, episode: number) =>
  `S${pad(season)}E${pad(episode)}`;

describe('history-5: the diary dedupes', () => {
  it('the same items twice, or overlapping pages, give the months of once', () => {
    fc.assert(
      fc.property(itemsArb, itemsArb, zoneArb, (a, b, zone) => {
        const both = [...a, ...b, ...a];
        expect(buildDiary(both, undefined, zone)).toEqual(
          buildDiary(uniqueItems(both), undefined, zone),
        );
      }),
    );
  });

  it('a month counts its distinct items (its line without /stats/years)', () => {
    fc.assert(
      fc.property(itemsArb, zoneArb, (items, zone) => {
        const perMonth = new Map<string, number>();
        for (const item of uniqueItems(items)) {
          const key = dayKeyIn(item.watchedAt, zone).slice(0, 7);
          perMonth.set(key, (perMonth.get(key) ?? 0) + 1);
        }
        for (const month of buildDiary([...items, ...items], undefined, zone)) {
          const count = perMonth.get(month.key) ?? 0;
          expect(month.line).toBe(`${count} episode${count === 1 ? '' : 's'}`);
          const episodes = month.days.flatMap((day) =>
            day.rows.flatMap((row) => row.episodes),
          );
          expect(episodes).toHaveLength(count);
        }
      }),
    );
  });
});

describe('history-6: keys are unique', () => {
  it('rows in the diary, episodes in a row, days in a month, months in the list', () => {
    fc.assert(
      fc.property(itemsArb, zoneArb, (items, zone) => {
        const months = buildDiary(items, undefined, zone);
        const unique = (keys: ReadonlyArray<string>) =>
          expect(new Set(keys).size).toBe(keys.length);
        unique(months.map((month) => month.key));
        unique(rowsOf(months).map((row) => row.key));
        for (const month of months) {
          unique(month.days.map((day) => day.key));
        }
        for (const row of rowsOf(months)) {
          unique(row.episodes.map((episode) => episode.key));
        }
      }),
    );
  });
});

describe('history-7: order is canonical', () => {
  it('months, days, rows and episodes in their order', () => {
    fc.assert(
      fc.property(itemsArb, zoneArb, (items, zone) => {
        const months = buildDiary(items, undefined, zone);
        const keys = months.map((month) => month.key);
        expect(keys).toEqual([...keys].sort().reverse());
        for (const month of months) {
          const days = month.days.map((day) => day.key);
          expect(days).toEqual([...days].sort().reverse());
          expect(days.every((day) => day.startsWith(month.key))).toBe(true);
          for (const day of month.days) {
            const latest = day.rows.map((row) =>
              Math.max(...row.episodes.map((each) => watchedAtOf(each.key))),
            );
            day.rows.forEach((row, index) => {
              const next = day.rows[index + 1];
              if (next) {
                const a = latest[index] as number;
                const b = latest[index + 1] as number;
                expect(a > b || (a === b && row.seriesId < next.seriesId)).toBe(
                  true,
                );
              }
              row.episodes.forEach((episode, at) => {
                const after = row.episodes[at + 1];
                if (after) {
                  expect(
                    episode.season < after.season ||
                      (episode.season === after.season &&
                        episode.episode <= after.episode),
                  ).toBe(true);
                }
              });
            });
          }
        }
      }),
    );
  });

  it('any input order gives the same diary when no episode repeats in a row', () => {
    fc.assert(
      fc.property(
        storedItemsArb().chain((items) =>
          fc.tuple(
            fc.constant(items),
            fc.shuffledSubarray(items, {
              maxLength: items.length,
              minLength: items.length,
            }),
          ),
        ),
        zoneArb,
        ([items, shuffled], zone) => {
          expect(buildDiary(shuffled, undefined, zone)).toEqual(
            buildDiary(items, undefined, zone),
          );
        },
      ),
    );
  });

  it('counterexample: one episode twice on one day takes the input’s order', () => {
    const first: DiaryItem = {
      episodeNumber: 1,
      episodeTitle: 'Pilot',
      runtime: 30,
      seasonNumber: 1,
      seriesId: 1,
      slug: 'show-1',
      source: 'here',
      title: 'Show 1',
      watchedAt: Date.UTC(2024, 2, 10, 9),
    };
    const again: DiaryItem = {
      ...first,
      source: 'netflix-sync',
      watchedAt: Date.UTC(2024, 2, 10, 21),
    };
    const one = buildDiary([first, again]);
    const other = buildDiary([again, first]);
    expect(one).not.toEqual(other);
  });
});

describe('history-8: a row’s aggregates match its episodes', () => {
  it('runtime, season, title, bulk and range', () => {
    fc.assert(
      fc.property(itemsArb, zoneArb, (items, zone) => {
        const built = itemsByRow(items, zone);
        for (const row of rowsOf(buildDiary(items, undefined, zone))) {
          const source = built.get(row.key) as DiaryItem[];
          const { episodes } = row;
          const first = episodes[0];
          const last = episodes.at(-1);
          if (!first || !last) {
            throw new Error(`empty row ${row.key}`);
          }
          expect(row.runtime).toBe(
            source.reduce((sum, item) => sum + item.runtime, 0),
          );
          expect(row.runtime).toBe(
            episodes.reduce((sum, episode) => sum + episode.runtime, 0),
          );
          expect(row.season).toBe(last.season);
          if (episodes.length > 1) {
            expect(row.title).toBeNull();
          } else {
            expect(row.title).toBe(source[0]?.episodeTitle || null);
          }
          const at = new Set(episodes.map((each) => watchedAtOf(each.key)));
          expect(row.bulk).toBe(episodes.length >= 2 && at.size === 1);
          const sameEpisode =
            first.season === last.season && first.episode === last.episode;
          expect(row.range).toBe(
            sameEpisode
              ? code(first.season, first.episode)
              : first.season === last.season
                ? `${code(first.season, first.episode)}–E${pad(last.episode)}`
                : `${code(first.season, first.episode)}–${code(last.season, last.episode)}`,
          );
        }
      }),
    );
  });
});

describe('history-9: head and line tags are exclusive', () => {
  const elsewhere = (item: DiaryItem) =>
    item.source !== undefined && item.source !== 'here';

  it('a head tag for one source from elsewhere, line tags for a mixed run, nothing otherwise', () => {
    fc.assert(
      fc.property(itemsArb, zoneArb, (items, zone) => {
        const built = itemsByRow(items, zone);
        for (const row of rowsOf(buildDiary(items, undefined, zone))) {
          const source = built.get(row.key) as DiaryItem[];
          const lines = row.episodes.map((episode) => episode.tag);
          const sources = new Set(source.map((item) => item.source));
          if (!source.some(elsewhere)) {
            expect(row.tag).toBeNull();
            expect(lines.every((tag) => tag === null)).toBe(true);
            continue;
          }
          if (row.tag !== null) {
            expect(lines.every((tag) => tag === null)).toBe(true);
            expect([...sources]).toEqual([row.tag.source]);
            expect(row.tag.source).not.toBe('here');
            expect(row.tag.lastImport).toBe(
              source.every((item) => item.lastImport === true),
            );
          } else {
            expect(sources.size).toBeGreaterThan(1);
            expect(lines.some((tag) => tag !== null)).toBe(true);
          }
          for (const tag of lines) {
            if (tag?.lastImport) {
              expect(tag.source).toBe('csv');
            }
          }
        }
      }),
    );
  });
});

type Command =
  | Readonly<{ kind: 'append' | 'prepend'; items: DiaryItem[] }>
  | Readonly<{ kind: 'zone'; zone: string }>
  | Readonly<{ kind: 'years' }>
  | Readonly<{ kind: 'same' }>
  | Readonly<{ kind: 'replace'; index: number; runtime: number }>;

const commandArb: fc.Arbitrary<Command> = fc.oneof(
  fc.record({
    items: fc.array(diaryItemArb(), { maxLength: 12 }),
    kind: fc.constantFrom('append' as const, 'prepend' as const),
  }),
  fc.record({ kind: fc.constant('zone' as const), zone: zoneArb }),
  fc.record({ kind: fc.constant('years' as const) }),
  fc.record({ kind: fc.constant('same' as const) }),
  fc.record({
    index: fc.nat(),
    kind: fc.constant('replace' as const),
    runtime: fc.integer({ max: 90, min: 0 }),
  }),
);

/** Each month key with its items in list order, as `createDiary` groups them */
const monthItems = (items: ReadonlyArray<DiaryItem>, zone: string) => {
  const months = new Map<string, DiaryItem[]>();
  for (const item of items) {
    const key = dayKeyIn(item.watchedAt, zone).slice(0, 7);
    months.set(key, [...(months.get(key) ?? []), item]);
  }
  return months;
};
const sameRefs = (a: ReadonlyArray<unknown> = [], b: ReadonlyArray<unknown>) =>
  a.length === b.length && a.every((each, index) => each === b[index]);

describe('history-11, -12: createDiary is buildDiary, and keeps what did not change', () => {
  it('any sequence of pages, zones and years gives the from-scratch diary', () => {
    fc.assert(
      fc.property(
        fc.array(commandArb, { maxLength: 10, minLength: 1 }),
        (commands) => {
          const diary = createDiary();
          let items: DiaryItem[] = [];
          let zone = 'UTC';
          let years: Years | undefined;
          let previous: Readonly<{
            months: ReadonlyArray<DiaryMonth>;
            rows: ReadonlyMap<string, DiaryRow>;
            byMonth: ReadonlyMap<string, DiaryItem[]>;
            byRow: ReadonlyMap<string, DiaryItem[]>;
            years: Years | undefined;
            zone: string;
          }> | null = null;
          for (const command of commands) {
            switch (command.kind) {
              case 'append':
                items = [...items, ...command.items];
                break;
              case 'prepend':
                items = [...command.items, ...items];
                break;
              case 'zone':
                zone = command.zone;
                break;
              case 'years':
                // a fresh /stats/years read: a new object, maybe new counts
                years = yearsOf(items, zone);
                break;
              case 'replace': {
                // a field changed: callers hand in a new item object
                const index = command.index % Math.max(items.length, 1);
                const old = items[index];
                if (old) {
                  items = items.map((item, at) =>
                    at === index ? { ...old, runtime: command.runtime } : item,
                  );
                }
                break;
              }
              case 'same':
                break;
            }
            const months = diary(items, years, zone);
            expect(months).toEqual(buildDiary(items, years, zone));

            const byMonth = monthItems(items, zone);
            const byRow = itemsByRow(items, zone);
            const rows = new Map(rowsOf(months).map((row) => [row.key, row]));
            if (previous && previous.zone === zone) {
              if (command.kind === 'same') {
                expect(months).toBe(previous.months);
              }
              for (const month of months) {
                const was = previous.months.find(
                  (each) => each.key === month.key,
                );
                if (
                  was &&
                  previous.years === years &&
                  sameRefs(
                    previous.byMonth.get(month.key),
                    byMonth.get(month.key) ?? [],
                  )
                ) {
                  expect(month).toBe(was);
                }
              }
              for (const [key, row] of rows) {
                const was = previous.rows.get(key);
                // a row keeps its object while its own items do (the
                // first of each identity, as the diary keeps them)
                if (
                  was &&
                  sameRefs(previous.byRow.get(key), byRow.get(key) ?? [])
                ) {
                  expect(row).toBe(was);
                }
              }
            }
            previous = { byMonth, byRow, months, rows, years, zone };
          }
        },
      ),
      { numRuns: 200 },
    );
  });
});

describe('history-13: the month line matches the month index', () => {
  /** Loose years, unlike `yearsArb`: totals apart from their months, a year twice */
  const looseYearsArb: fc.Arbitrary<Years> = fc.array(
    fc.record({
      episodes: fc.nat({ max: 400 }),
      months: fc.array(
        fc.record({
          // 0: a month with only specials (they never count in stats)
          episodes: fc.oneof(fc.constant(0), fc.nat({ max: 120 })),
          minutes: fc.nat({ max: 9000 }),
        }),
        { maxLength: 12, minLength: 12 },
      ),
      year: fc.integer({ max: 2025, min: 2000 }),
    }),
    { maxLength: 3 },
  );

  it('the index’s count when it has one, else what is loaded', () => {
    fc.assert(
      fc.property(
        monthKeyArb,
        fc.option(looseYearsArb, { nil: undefined }),
        fc.nat({ max: 300 }),
        fc.boolean(),
        (key, someYears, loaded, holdsKey) => {
          const year = Number(key.slice(0, 4));
          const month = Number(key.slice(5, 7)) - 1;
          // often the index has the month's year
          const [head, ...rest] = someYears ?? [];
          const years =
            holdsKey && head ? [{ ...head, year }, ...rest] : someYears;
          const stats = years?.find((row) => row.year === year)?.months?.[
            month
          ];
          const line = monthLine(key, years, loaded);
          const count = stats && stats.episodes > 0 ? stats.episodes : loaded;
          expect(
            line.startsWith(`${count.toLocaleString('en-GB')} episode`),
          ).toBe(true);
          expect(line.split(' · ')[0]).toBe(
            `${count.toLocaleString('en-GB')} episode${count === 1 ? '' : 's'}`,
          );
          // the month's time comes with the index's count, never with what is loaded
          const time =
            stats && stats.episodes > 0
              ? (formatRuntime(stats.minutes) ?? '')
              : '';
          expect(line.split(' · ')[1] ?? '').toBe(time);
        },
      ),
    );
  });
});

it('identityOf names what the diary dedupes on', () => {
  // keeps the helper honest: four fields, in the diary's order
  expect(
    identityOf({
      episodeNumber: 3,
      episodeTitle: '',
      runtime: 0,
      seasonNumber: 2,
      seriesId: 9,
      slug: 's',
      title: 't',
      watchedAt: 5,
    }),
  ).toBe('9:2:3:5');
});

/**
 * Years as /stats/years sends them (calendar.ts): newest first, a year's
 * total its months'. Now and then a year whose months are all 0 (a month
 * entry left at 0) or one without months (an answer cached before them).
 */
const yearsArb = fc
  .uniqueArray(fc.integer({ max: 2025, min: 2000 }), { maxLength: 5 })
  .chain((years) =>
    fc.tuple(
      ...[...years]
        .sort((a, b) => b - a)
        .map((year) =>
          fc.record({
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
            shape: fc.constantFrom('full', 'full', 'full', 'zero', 'old'),
            year: fc.constant(year),
          }),
        ),
    ),
  )
  .map((years) =>
    years.map(({ months, shape, year }) => {
      const kept =
        shape === 'zero'
          ? months.map((month) => ({ ...month, episodes: 0 }))
          : months;
      const episodes = kept.reduce((sum, month) => sum + month.episodes, 0);
      return shape === 'old'
        ? { episodes: Math.max(episodes, 1), year }
        : { episodes, months: kept, year };
    }),
  );

/** Every month key with regular episodes in the years */
const keysWithEpisodes = (years: Years) =>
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
        yearsArb,
        fc.option(monthKeyArb, { nil: null }),
        (years, from) => {
          // newest year first: the first year at or before the jump with a
          // month up to it answers; one without its months can't tell (null)
          let expected: string | null = null;
          for (const year of years) {
            if (
              year.episodes === 0 ||
              (from !== null && year.year > Number(from.slice(0, 4)))
            ) {
              continue;
            }
            if (!year.months) {
              break;
            }
            const candidates = keysWithEpisodes([year])
              .filter((key) => from === null || key <= from)
              .sort();
            expected = candidates.at(-1) ?? null;
            if (expected) {
              break;
            }
          }
          expect(openingMonth(monthIndex(years), from)).toBe(expected);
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
        // bounded: a Newer that names its own month would loop for ever
        while (at && reached.length <= 12 * 26) {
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
