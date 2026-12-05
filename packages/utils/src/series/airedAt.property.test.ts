import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { airedBySeason, countedSeasonsAt } from './airedAt';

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

/**
 * A show as it really aired: its episodes in order, the first `airedCount`
 * out. Seasons that started have a past air date; the next episode to air
 * is the first unaired one, or none (not announced, or nothing left).
 * TMDB's last aired episode is right, or a special, missing, or stuck in an
 * earlier episode. Seasons may number on across seasons.
 */
const aired = fc
  .record({
    counts: fc.array(fc.integer({ max: 6, min: 1 }), {
      maxLength: 4,
      minLength: 1,
    }),
    frontier: fc.nat(),
    lastKind: fc.constantFrom('right', 'right', 'special', 'none', 'stuck'),
    nextAnnounced: fc.boolean(),
    nextHasAired: fc.boolean(),
    numberedOn: fc.boolean(),
    pick: fc.nat(),
    status: fc.constantFrom(
      'Returning Series',
      'In Production',
      'Ended',
      'Canceled',
    ),
  })
  .map((input) => {
    let first = 1;
    const seasons = input.counts.map((episodeCount, index) => {
      const season = {
        episodeCount,
        seasonNumber: index + 1,
        ...(input.numberedOn && { firstEpisodeNumber: first }),
      };
      first += episodeCount;
      return season;
    });
    const order = seasons.flatMap((season) =>
      Array.from({ length: season.episodeCount }, (_, index) => ({
        episodeNumber: (season.firstEpisodeNumber ?? 1) + index,
        seasonNumber: season.seasonNumber,
      })),
    );
    const airedCount = input.frontier % (order.length + 1);
    const allOut = airedCount === order.length;
    const next = allOut || !input.nextAnnounced ? null : order[airedCount]!;
    // Episodes still to come with none announced: a show that is still
    // being made (an Ended show lists none left to air)
    const status =
      !allOut && next === null
        ? input.status === 'Ended' || input.status === 'Canceled'
          ? 'Returning Series'
          : input.status
        : input.status;
    const right = airedCount > 0 ? order[airedCount - 1]! : null;
    const last =
      input.lastKind === 'right'
        ? right
        : input.lastKind === 'special'
          ? { episodeNumber: 1, seasonNumber: 0 }
          : input.lastKind === 'stuck' && airedCount > 0
            ? order[input.pick % airedCount]!
            : null;
    const firstIndexOf = (seasonNumber: number) =>
      order.findIndex((episode) => episode.seasonNumber === seasonNumber);
    const withDates = seasons.map((season) => ({
      ...season,
      airDate: firstIndexOf(season.seasonNumber) < airedCount ? PAST : FUTURE,
    }));
    // What really aired per season: the next episode too once its day came
    const outCount = airedCount + (next && input.nextHasAired ? 1 : 0);
    const truth = Object.fromEntries(
      seasons.map((season) => [
        season.seasonNumber,
        order
          .slice(0, outCount)
          .filter((episode) => episode.seasonNumber === season.seasonNumber)
          .length,
      ]),
    ) as Record<number, number>;
    return {
      allOut,
      input: {
        last,
        next,
        nextHasAired: input.nextHasAired,
        now: NOW,
        seasons: withDates,
        status,
      },
      lastIsRight: input.lastKind === 'right' || airedCount === 0,
      truth,
    };
  });

describe('airedBySeason on shows as they aired (lists-3)', () => {
  it('counts exactly what aired when TMDB names the last aired episode', () => {
    fc.assert(
      fc.property(
        aired.filter(({ lastIsRight }) => lastIsRight),
        ({ input, truth }) => {
          expect(airedBySeason(input)).toEqual(truth);
        },
      ),
    );
  });

  it('whatever TMDB says was last, never counts an episode that has not aired, and counts every season the later seasons or the end prove', () => {
    fc.assert(
      fc.property(aired, ({ allOut, input, truth }) => {
        const bySeason = airedBySeason(input);
        const started = input.seasons
          .filter((season) => season.airDate === PAST)
          .map((season) => season.seasonNumber);
        const latestStarted = Math.max(0, ...started);
        const over =
          input.next === null &&
          (input.status === 'Ended' || input.status === 'Canceled');
        for (const season of input.seasons) {
          const n = season.seasonNumber;
          expect(bySeason[n]).toBeLessThanOrEqual(truth[n]!);
          const proven =
            started.includes(n) &&
            input.next?.seasonNumber !== n &&
            (n < latestStarted || over);
          if (proven) {
            expect(bySeason[n]).toBe(season.episodeCount);
          }
          if (input.next?.seasonNumber === n) {
            expect(bySeason[n]).toBe(truth[n]);
          }
        }
        if (allOut && over) {
          expect(bySeason).toEqual(truth);
        }
      }),
    );
  });
});

/**
 * Past bug c012869cd: TMDB's last episode a special (dropped from the facts)
 * left every season's aired count at 0, so a show that had aired read as one
 * still to premiere and counted its dated, unaired season too.
 */
describe('countedSeasonsAt (lists-12)', () => {
  const facts = fc
    .record({
      counts: fc.array(fc.integer({ max: 8, min: 1 }), {
        maxLength: 4,
        minLength: 4,
      }),
      dates: fc.array(fc.constantFrom(PAST, FUTURE, ''), {
        maxLength: 4,
        minLength: 1,
      }),
      // TMDB's last episode a special, or missing: the facts hold none
      lastIn: fc.option(fc.nat(), { nil: null }),
      status: fc.constantFrom(
        'Returning Series',
        'Canceled',
        'Ended',
        'In Production',
      ),
    })
    .map(({ counts, dates, lastIn, status }) => {
      // Seasons air in order: none still to start comes before one that aired
      const inOrder = [
        ...dates.filter((date) => date !== FUTURE),
        ...dates.filter((date) => date === FUTURE),
      ];
      const seasons = inOrder.map((airDate, index) => ({
        airDate,
        episodeCount: counts[index]!,
        seasonNumber: index + 1,
      }));
      const aired = seasons.filter((season) => season.airDate === PAST);
      const lastSeason =
        lastIn === null || aired.length === 0
          ? null
          : aired[lastIn % aired.length]!;
      return {
        lastEpisodeToAir: lastSeason && {
          airDate: PAST,
          episodeNumber: 1 + (lastIn! % lastSeason.episodeCount),
          runtime: null,
          seasonNumber: lastSeason.seasonNumber,
        },
        nextEpisodeToAir: null,
        seasons,
        status,
      };
    });

  it('lists-12: counts every season whose air date has passed, and none still to start once one has, whatever TMDB names as last aired', () => {
    fc.assert(
      fc.property(facts, (show) => {
        const counted = new Set(
          countedSeasonsAt(show, NOW).map((season) => season.seasonNumber),
        );
        const started = show.seasons.filter(
          (season) => season.airDate === PAST,
        );
        for (const season of started) {
          expect(counted.has(season.seasonNumber)).toBe(true);
        }
        if (started.length > 0) {
          for (const season of show.seasons) {
            if (season.airDate === FUTURE) {
              expect(counted.has(season.seasonNumber)).toBe(false);
            }
          }
        }
      }),
    );
  });
});
