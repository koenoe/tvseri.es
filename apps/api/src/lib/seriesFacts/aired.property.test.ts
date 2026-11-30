import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { airedBySeason } from './aired';

fc.configureGlobal({ numRuns: 400, seed: 20261130 });

const NOW = Date.parse('2026-06-01T12:00:00Z');
const PAST = '2020-01-01';
const FUTURE = '2027-01-01';

/**
 * A show as TMDB describes it: regular seasons 1..n (each started or not,
 * any status, also Canceled while still airing), the last aired episode
 * and the next one to air after it, in order
 */
const show = fc
  .record({
    counts: fc.array(fc.integer({ max: 8, min: 1 }), {
      maxLength: 4,
      minLength: 1,
    }),
    lastBack: fc.nat(),
    nextAt: fc.nat(),
    nextHasAired: fc.boolean(),
    started: fc.array(fc.boolean(), { maxLength: 4, minLength: 4 }),
    status: fc.constantFrom(
      'Returning Series',
      'Canceled',
      'Ended',
      'In Production',
    ),
    withLast: fc.boolean(),
  })
  .map(
    ({ counts, lastBack, nextAt, nextHasAired, started, status, withLast }) => {
      const seasons = counts.map((episodeCount, index) => ({
        airDate: started[index] ? PAST : FUTURE,
        episodeCount,
        seasonNumber: index + 1,
      }));
      // Every episode in order; the next is one of them, the last before it
      const order = seasons.flatMap((season) =>
        Array.from({ length: season.episodeCount }, (_, index) => ({
          episodeNumber: index + 1,
          seasonNumber: season.seasonNumber,
        })),
      );
      const nextIndex = nextAt % order.length;
      const next = order[nextIndex]!;
      const last =
        withLast && nextIndex > 0
          ? order[nextIndex - 1 - (lastBack % nextIndex)]!
          : null;
      return { last, next, nextHasAired, seasons, status };
    },
  );

describe('airedBySeason (lists-3, the aired floor)', () => {
  it("never counts the next episode's season past it, even for a show called Canceled or Ended", () => {
    fc.assert(
      fc.property(show, ({ last, next, nextHasAired, seasons, status }) => {
        const bySeason = airedBySeason({
          last,
          next,
          nextHasAired,
          now: NOW,
          seasons,
          status,
        });
        expect(bySeason[next.seasonNumber]).toBeLessThanOrEqual(
          nextHasAired ? next.episodeNumber : next.episodeNumber - 1,
        );
      }),
    );
  });

  it('counts every season before the last aired one in full, and none past its episodes', () => {
    fc.assert(
      fc.property(show, ({ last, next, nextHasAired, seasons, status }) => {
        const bySeason = airedBySeason({
          last,
          next,
          nextHasAired,
          now: NOW,
          seasons,
          status,
        });
        for (const season of seasons) {
          const count = bySeason[season.seasonNumber]!;
          expect(count).toBeGreaterThanOrEqual(0);
          expect(count).toBeLessThanOrEqual(season.episodeCount);
          if (last && season.seasonNumber < last.seasonNumber) {
            expect(count).toBe(season.episodeCount);
          }
        }
      }),
    );
  });
});
