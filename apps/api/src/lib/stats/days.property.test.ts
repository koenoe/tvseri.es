import {
  addDaysUtc,
  dayKeyIn,
  isoWeekOf,
  mondayOfIsoWeek,
  zonedParts,
} from '@tvseri.es/utils';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { instant2025, SEED, segmentItems, statsZone } from './arbitraries';
import { calculateMetrics } from './calculations';
import { dayMs, daysInYearSoFar, localWeekIndex, longestRun } from './days';
import { calculateDaily, calculateShows } from './segments';

const RUNS = { numRuns: 200, seed: SEED } as const;

/** Days within two months of a start in any year: close enough to make runs */
const days = fc
  .tuple(
    fc.integer({ max: 2030, min: 2000 }),
    fc.array(fc.integer({ max: 60, min: 0 }), { maxLength: 40 }),
  )
  .map(([year, offsets]) =>
    offsets.map((offset) => addDaysUtc(`${year}-12-01`, offset)),
  );

/** Each run's length from where it starts, by walking day by day */
const runsByWalking = (input: ReadonlyArray<string>) => {
  const present = new Set(input);
  return [...present]
    .filter((day) => !present.has(addDaysUtc(day, -1)))
    .map((from) => {
      let to = from;
      while (present.has(addDaysUtc(to, 1))) {
        to = addDaysUtc(to, 1);
      }
      return { days: (dayMs(to) - dayMs(from)) / 86_400_000 + 1, from, to };
    });
};

describe('longestRun', () => {
  it('is the longest run of consecutive days, the earliest on a tie', () => {
    fc.assert(
      fc.property(days, (input) => {
        const runs = runsByWalking(input);
        const longest = Math.max(0, ...runs.map((run) => run.days));
        const expected =
          runs
            .filter((run) => run.days === longest)
            .sort((a, b) => a.from.localeCompare(b.from))[0] ?? null;
        expect(longestRun(input)).toEqual(expected);
      }),
      RUNS,
    );
  });

  it('is the same for any order of the days and for repeated days', () => {
    fc.assert(
      fc.property(
        days.chain((input) =>
          fc.tuple(
            fc.constant(input),
            fc.shuffledSubarray([...input, ...input], {
              minLength: input.length * 2,
            }),
          ),
        ),
        ([input, shuffledTwice]) => {
          expect(longestRun(shuffledTwice)).toEqual(longestRun(input));
          expect(longestRun(input) === null).toBe(input.length === 0);
        },
      ),
      RUNS,
    );
  });
});

const isLeap = (year: number) =>
  (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

describe('daysInYearSoFar', () => {
  const now = fc.integer({
    max: Date.UTC(2030, 0, 1),
    min: Date.UTC(2001, 0, 1),
  });

  it('is the whole of a past year and today’s day of the year in the current one', () => {
    fc.assert(
      fc.property(
        now,
        statsZone,
        fc.integer({ max: 5, min: 0 }),
        (at, zone, yearsBack) => {
          const today = zonedParts(at, zone);
          const year = today.year - yearsBack;
          const result = daysInYearSoFar(year, zone, at);
          if (yearsBack > 0) {
            expect(result).toBe(isLeap(year) ? 366 : 365);
          } else {
            const dayOfYear =
              (Date.UTC(year, today.month - 1, today.day) -
                Date.UTC(year, 0, 1)) /
                86_400_000 +
              1;
            expect(result).toBe(dayOfYear);
          }
          expect(result).toBeGreaterThanOrEqual(1);
          expect(result).toBeLessThanOrEqual(366);
        },
      ),
      RUNS,
    );
  });

  it('gives the tiles an average per day over the year so far', () => {
    fc.assert(
      fc.property(segmentItems(), statsZone, instant2025, (items, zone, at) => {
        const metrics = calculateMetrics(items, 2025, zone, at);
        const days = daysInYearSoFar(2025, zone, at);
        expect(metrics.avgPerDay).toBe(
          Math.round((items.length / days) * 10) / 10,
        );
      }),
      RUNS,
    );
  });
});

describe('the days a year counts', () => {
  it('gives the Longest streak tile the run the heatmap brackets', () => {
    fc.assert(
      fc.property(segmentItems(), statsZone, (items, zone) => {
        const tile = calculateMetrics(
          items,
          2025,
          zone,
          Date.UTC(2026, 5, 1),
        ).longestStreak;
        expect(tile).toBe(calculateDaily(items, zone).longestStreak?.days ?? 0);
      }),
      RUNS,
    );
  });

  it('puts a watch in the week bar of the week its heatmap day is in', () => {
    fc.assert(
      fc.property(instant2025, statsZone, (watchedAt, zone) => {
        const day = dayKeyIn(watchedAt, zone);
        fc.pre(day.startsWith('2025-'));
        const item = {
          episodeNumber: 1,
          posterPath: '',
          runtime: 30,
          seasonNumber: 1,
          seriesId: 1,
          slug: 'show',
          title: 'Show',
          watchedAt,
        };
        const busiestWeek = calculateDaily([item], zone).busiestWeek;
        const index = localWeekIndex(watchedAt, zone, 2025);

        expect(busiestWeek?.from).toBe(mondayOfIsoWeek(isoWeekOf(day)));
        expect(
          localWeekIndex(dayMs(busiestWeek?.from ?? ''), 'UTC', 2025),
        ).toBe(index);
        expect(calculateShows([item], 2025, zone).shows[0]?.weeks[index]).toBe(
          1,
        );
      }),
      RUNS,
    );
  });
});
