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
  it('names a renewal only for a season TMDB lists, after the last one to air', () => {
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
          const { renewedSeason } = seasonsOutlook(status, seasons);
          const aired = seasons.filter((season) => season.started);
          if (renewedSeason === null) {
            return;
          }
          expect(status).toBe('Returning Series');
          expect(seasons.map((season) => season.seasonNumber)).toContain(
            renewedSeason,
          );
          expect(renewedSeason).toBeGreaterThan(
            Math.max(...aired.map((season) => season.seasonNumber)),
          );
        },
      ),
      RUNS,
    );
  });
});
