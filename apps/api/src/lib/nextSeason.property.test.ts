import type { TvSeries } from '@tvseri.es/schemas';
import { addDaysUtc, todayUtc } from '@tvseri.es/utils';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { nextSeasonOutlook } from './nextSeason';

/**
 * Past bug f0eb36d79: with a special as TMDB's last episode, the latest
 * season's aired count is 0, so it read as not started and a running show
 * waited for the season it had already aired.
 */

const RUNS = { numRuns: 300, seed: 20261205 } as const;

const NOW = Date.UTC(2026, 11, 5, 12);
const TODAY = todayUtc(NOW);

type Season = NonNullable<TvSeries['seasons']>[number];

const seasonArb = fc.record({
  /** TMDB's aired count, 0 for a season that started too (its last a special) */
  aired: fc.nat({ max: 12 }),
  /** Days from today; null: undated */
  airedIn: fc.option(fc.integer({ max: 400, min: -2000 }), { nil: null }),
  episodes: fc.nat({ max: 12 }),
  seasonNumber: fc.integer({ max: 9, min: 1 }),
});

const showArb = fc
  .uniqueArray(seasonArb, {
    maxLength: 5,
    minLength: 1,
    selector: (season) => season.seasonNumber,
  })
  .map((seasons) =>
    seasons.map(
      (season) =>
        ({
          airDate:
            season.airedIn === null ? '' : addDaysUtc(TODAY, season.airedIn),
          // TMDB counts nothing aired before the season's day
          numberOfAiredEpisodes:
            season.airedIn !== null && season.airedIn <= 0
              ? Math.min(season.aired, season.episodes)
              : 0,
          numberOfEpisodes: season.episodes,
          seasonNumber: season.seasonNumber,
        }) as Season,
    ),
  );

describe('nextSeasonOutlook (properties)', () => {
  it('calendar-3: the coming season of a running show is never one that has already started, whatever TMDB counts as aired', () => {
    fc.assert(
      fc.property(showArb, (seasons) => {
        const outlook = nextSeasonOutlook(
          { nextEpisodeToAir: null, seasons, status: 'Returning Series' },
          NOW,
        );
        const started = seasons.filter(
          (season) =>
            (season.numberOfAiredEpisodes ?? 0) > 0 ||
            (season.airDate !== '' && season.airDate <= TODAY),
        );
        if (started.length === 0) {
          expect(outlook).toBeUndefined();
          return;
        }
        const last = Math.max(...started.map((season) => season.seasonNumber));
        if (!outlook) {
          // only the rest of a split season goes unnamed
          const latest = started.find((season) => season.seasonNumber === last);
          const aired = latest?.numberOfAiredEpisodes ?? 0;
          expect(aired > 0 && aired < (latest?.numberOfEpisodes ?? 0)).toBe(
            true,
          );
          return;
        }
        expect(outlook.season).toBeGreaterThan(last);
        if ('date' in outlook) {
          expect(outlook.date > TODAY).toBe(true);
        }
      }),
      RUNS,
    );
  });
});
