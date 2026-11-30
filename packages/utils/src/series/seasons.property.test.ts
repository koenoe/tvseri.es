import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { seasonsOutlook } from './seasons';

const RUNS = { numRuns: 300, seed: 20261130 } as const;

const listed = fc.uniqueArray(
  fc.record({
    seasonNumber: fc.integer({ max: 8, min: 1 }),
    started: fc.boolean(),
  }),
  { maxLength: 6, selector: (season) => season.seasonNumber },
);

describe('seasonsOutlook', () => {
  it('names the listed season right after the last one to air, for a returning show only', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(
          'Returning Series',
          'Ended',
          'Canceled',
          'In Production',
        ),
        listed,
        (status, seasons) => {
          const outlook = seasonsOutlook(status, seasons);
          const aired = seasons
            .filter((season) => season.started)
            .map((season) => season.seasonNumber);
          // The lowest listed season past the last aired one: never a
          // number TMDB doesn't list, never one that skips a listed season
          const next = seasons
            .map((season) => season.seasonNumber)
            .filter((seasonNumber) => seasonNumber > Math.max(...aired))
            .sort((a, b) => a - b)[0];
          expect(outlook.renewedSeason).toBe(
            status === 'Returning Series' && aired.length > 0
              ? (next ?? null)
              : null,
          );
          expect(outlook.airedSeasons).toBe(
            aired.length > 0 ? aired.length : seasons.length,
          );
        },
      ),
      RUNS,
    );
  });
});
