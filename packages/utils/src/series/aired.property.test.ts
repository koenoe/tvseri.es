import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { addDaysUtc, DAY_MS, startOfDayUtc, todayUtc } from '../time/utc';
import { hasAiredAt, isSeasonFullyAired } from './aired';

const RUNS = { numRuns: 300, seed: 20261130 } as const;

const instant = fc.integer({
  max: Date.UTC(2040, 0, 1),
  min: Date.UTC(2000, 0, 1),
});
const airDate = instant.map((ms) => todayUtc(ms));

describe('hasAiredAt', () => {
  it('turns true at the start of the air day in UTC and stays true', () => {
    fc.assert(
      fc.property(
        airDate,
        fc.integer({ max: 3 * DAY_MS, min: 0 }),
        (date, later) => {
          const start = Date.parse(`${date}T00:00:00Z`);
          expect(hasAiredAt(date, start - 1)).toBe(false);
          expect(hasAiredAt(date, start)).toBe(true);
          expect(hasAiredAt(date, start + later)).toBe(true);
        },
      ),
      RUNS,
    );
  });

  it('reads an ISO time as its UTC day', () => {
    fc.assert(
      fc.property(instant, instant, (at, now) => {
        expect(hasAiredAt(new Date(at).toISOString(), now)).toBe(
          startOfDayUtc(at) <= now,
        );
      }),
      RUNS,
    );
  });

  it('is never aired without a date that parses', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(null, undefined, '', 'TBA', '2026-13-45x'),
        instant,
        (date, now) => {
          expect(hasAiredAt(date, now)).toBe(false);
        },
      ),
      RUNS,
    );
  });
});

describe('isSeasonFullyAired', () => {
  const NOW = Date.UTC(2026, 10, 30);
  const TODAY = todayUtc(NOW);

  const season = fc
    .record({
      airedCount: fc.integer({ max: 12, min: 0 }),
      episodeCount: fc.integer({ max: 10, min: 0 }),
      firstEpisodeNumber: fc.option(fc.integer({ max: 40, min: 1 }), {
        nil: undefined,
      }),
      next: fc.option(
        fc.record({
          airDate: fc.option(
            fc.integer({ max: 10, min: -10 }).map((n) => addDaysUtc(TODAY, n)),
            { nil: null },
          ),
          // Its offset from the season's first episode
          episodeOffset: fc.integer({ max: 14, min: 0 }),
          sameSeason: fc.boolean(),
        }),
        { nil: null },
      ),
    })
    .map(({ next, ...rest }) => ({
      ...rest,
      next: next && {
        airDate: next.airDate,
        episodeNumber: (rest.firstEpisodeNumber ?? 1) + next.episodeOffset,
        seasonNumber: next.sameSeason ? 2 : 3,
      },
      seasonNumber: 2,
    }));

  it('is done only with every counted episode aired and no later episode of it to come', () => {
    fc.assert(
      fc.property(season, (input) => {
        const last = (input.firstEpisodeNumber ?? 1) + input.episodeCount - 1;
        const nextOfItsOwn = input.next?.seasonNumber === input.seasonNumber;
        const nextStillToCome =
          nextOfItsOwn &&
          (input.next!.episodeNumber > last ||
            !hasAiredAt(input.next!.airDate, NOW));
        expect(isSeasonFullyAired(input, NOW)).toBe(
          input.episodeCount > 0 &&
            input.airedCount >= input.episodeCount &&
            !nextStillToCome,
        );
      }),
      RUNS,
    );
  });
});
