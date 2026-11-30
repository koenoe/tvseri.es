import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { instant2025, SEED, statsZone } from './arbitraries';
import { foldCalendar, seriesCalendar } from './calendar';
import { type AllTimeItem, calculateAllTime } from './segments';

const RUNS = { numRuns: 200, seed: SEED } as const;

/** Every watch of a user: dated or not, specials (season 0) among them */
const allTimeItems = fc.array(
  fc.record({
    dateUnknown: fc.oneof(
      { arbitrary: fc.constant(undefined), weight: 4 },
      fc.constant(true),
    ),
    runtime: fc.option(fc.integer({ max: 70, min: 0 }), { nil: undefined }),
    seasonNumber: fc.oneof(
      { arbitrary: fc.integer({ max: 3, min: 1 }), weight: 4 },
      fc.constant(0),
    ),
    seriesId: fc.integer({ max: 6, min: 1 }),
    watchedAt: instant2025,
  }),
  { maxLength: 40 },
);

/** What the rollups path folds: each series' calendar from its own items */
const viaRollups = (items: ReadonlyArray<AllTimeItem>, zone: string) => {
  const ids = [...new Set(items.map((item) => item.seriesId))];
  return foldCalendar(
    ids.map((seriesId) => ({
      seriesId,
      ...seriesCalendar(
        items.filter((item) => item.seriesId === seriesId),
        zone,
      ),
    })),
    zone,
  );
};

describe('the all-time segment', () => {
  it('is the same from the per-show calendars as from every watched item', () => {
    fc.assert(
      fc.property(allTimeItems, statsZone, (items, zone) => {
        expect(viaRollups(items, zone)).toEqual(calculateAllTime(items, zone));
      }),
      RUNS,
    );
  });

  it('counts dated regular episodes in the years and months, the rest nowhere but undated', () => {
    fc.assert(
      fc.property(allTimeItems, statsZone, (items, zone) => {
        const stats = calculateAllTime(items, zone);
        const regular = items.filter((item) => item.seasonNumber !== 0);
        const dated = regular.filter((item) => !item.dateUnknown);

        for (const year of stats.years) {
          expect(
            (year.months ?? []).reduce(
              (total, month) => total + month.episodes,
              0,
            ),
          ).toBe(year.episodes);
        }
        expect(
          stats.years.reduce((total, year) => total + year.episodes, 0),
        ).toBe(dated.length);
        expect(stats.undated).toBe(regular.length - dated.length);

        const firstOf = new Map<number, number>();
        for (const item of dated) {
          firstOf.set(
            item.seriesId,
            Math.min(
              firstOf.get(item.seriesId) ?? item.watchedAt,
              item.watchedAt,
            ),
          );
        }
        expect(new Map(stats.firstWatch)).toEqual(firstOf);
      }),
      RUNS,
    );
  });
});
