import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { seriesSeasons, statusLabel } from './status';

const RUNS = { numRuns: 300, seed: 20261130 } as const;

describe('statusLabel', () => {
  it('says a season is renewed only for the season it is given', () => {
    fc.assert(
      fc.property(
        fc.option(fc.integer({ max: 30, min: 1 }), { nil: null }),
        (renewedSeason) => {
          const label = statusLabel({
            renewedSeason,
            status: 'Returning Series',
          });
          expect(label).toBe(
            renewedSeason
              ? `S${String(renewedSeason).padStart(2, '0')} renewed`
              : 'Returning',
          );
        },
      ),
      RUNS,
    );
  });
});

describe('seriesSeasons', () => {
  it('renews the listed season right after the last one started, and only that', () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(
          fc.record({
            hasAired: fc.boolean(),
            numberOfAiredEpisodes: fc.integer({ max: 10, min: 0 }),
            seasonNumber: fc.integer({ max: 8, min: 1 }),
          }),
          { minLength: 1, selector: (season) => season.seasonNumber },
        ),
        (seasons) => {
          const { renewedSeason } = seriesSeasons({
            numberOfSeasons: seasons.length,
            seasons,
            status: 'Returning Series',
          } as Parameters<typeof seriesSeasons>[0]);
          // A season has started with an aired episode or TMDB's flag
          const started = seasons
            .filter(
              (season) => season.numberOfAiredEpisodes > 0 || season.hasAired,
            )
            .map((season) => season.seasonNumber);
          const next = seasons
            .map((season) => season.seasonNumber)
            .filter((seasonNumber) => seasonNumber > Math.max(...started))
            .sort((a, b) => a - b)[0];
          expect(renewedSeason).toBe(
            started.length > 0 ? (next ?? null) : null,
          );
        },
      ),
      RUNS,
    );
  });
});
