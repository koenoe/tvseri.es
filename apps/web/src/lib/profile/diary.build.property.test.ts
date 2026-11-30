import type { StatsYears } from '@tvseri.es/schemas';
import { dayKeyIn, formatRuntime } from '@tvseri.es/utils';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  buildDiary,
  createDiary,
  type DiaryMonth,
  type DiaryRow,
  monthLine,
} from './diary';
import {
  diaryItemArb,
  identityOf,
  monthKeyArb,
  storedItemsArb,
  uniqueItems,
  yearsOf,
  zoneArb,
} from './diary.arbitraries';
import type { DiaryItem } from './views';

/**
 * Properties of the diary's grouping: dedupe, keys, order, row aggregates,
 * tags, and `createDiary`'s incremental build against `buildDiary` (the
 * History invariants history-5 to -9 and -11 to -13).
 */

fc.configureGlobal({ numRuns: 150, seed: 20261130 });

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

type Years = StatsYears['years'];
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
            const byRow = new Map<string, DiaryItem[]>();
            for (const item of uniqueItems(items)) {
              const key = `${dayKeyIn(item.watchedAt, zone)}:${item.seriesId}`;
              byRow.set(key, [...(byRow.get(key) ?? []), item]);
            }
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
  const yearsArb: fc.Arbitrary<Years> = fc.array(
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
        fc.option(yearsArb, { nil: undefined }),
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
