import { episodeCode } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { seasonBounds } from './episodeKind';
import { firstEpisodeNumbers } from './episodeNumbers';
import { showProgress } from './progress';

const RUNS = { numRuns: 500, seed: 20261130 } as const;

type Season = Readonly<{ seasonNumber: number; episodeCount: number }>;
type Named = Readonly<{ seasonNumber: number; episodeNumber: number }> | null;

/** Regular seasons 1..n (some still empty), in any order, specials or not */
const seasonsArb: fc.Arbitrary<ReadonlyArray<Season>> = fc
  .tuple(
    fc.array(fc.integer({ max: 30, min: 0 }), { maxLength: 5, minLength: 1 }),
    fc.option(fc.integer({ max: 20, min: 1 }), { nil: undefined }),
  )
  .map(([counts, specials]) => [
    ...counts.map((episodeCount, index) => ({
      episodeCount,
      seasonNumber: index + 1,
    })),
    ...(specials === undefined
      ? []
      : [{ episodeCount: specials, seasonNumber: 0 }]),
  ])
  .chain((seasons) =>
    fc.shuffledSubarray(seasons, {
      maxLength: seasons.length,
      minLength: seasons.length,
    }),
  );

const regularOf = (seasons: ReadonlyArray<Season>) =>
  seasons
    .filter((season) => season.seasonNumber > 0)
    .sort((a, b) => a.seasonNumber - b.seasonNumber);

/**
 * What TMDB names: any number, or one counted on across the seasons before
 * it (Naruto's S2E33), give or take the lag of a running season
 */
const namedArb = (seasons: ReadonlyArray<Season>): fc.Arbitrary<Named> => {
  const regular = regularOf(seasons);
  const before = (seasonNumber: number) =>
    regular
      .filter((season) => season.seasonNumber < seasonNumber)
      .reduce((sum, season) => sum + season.episodeCount, 0);
  return fc.option(
    fc.oneof(
      fc.record({
        episodeNumber: fc.integer({ max: 120, min: 1 }),
        seasonNumber: fc.integer({ max: 6, min: 0 }),
      }),
      fc
        .tuple(fc.constantFrom(...regular), fc.integer({ max: 33, min: 1 }))
        .map(([season, offset]) => ({
          episodeNumber: before(season.seasonNumber) + offset,
          seasonNumber: season.seasonNumber,
        })),
    ),
    { nil: null },
  );
};

const scenario = seasonsArb.chain((seasons) =>
  fc.tuple(fc.constant(seasons), namedArb(seasons), namedArb(seasons)),
);

it('only listed aired episodes count, including the finale after a gap', () => {
  fc.assert(
    fc.property(
      fc.uniqueArray(fc.integer({ max: 100, min: 1 }), {
        maxLength: 30,
        minLength: 2,
      }),
      fc.nat(),
      (sample, seed) => {
        const episodeNumbers = sample.sort((a, b) => a - b);
        const airedCount = 1 + (seed % episodeNumbers.length);
        const season = {
          airedCount,
          episodeCount: episodeNumbers.length,
          episodeNumbers,
          seasonNumber: 1,
        };
        const aired = episodeNumbers.slice(0, airedCount);
        const codes = aired.map((episodeNumber) =>
          episodeCode({ episodeNumber, seasonNumber: 1 }),
        );
        const progress = (watched: string[]) =>
          showProgress({ seasons: [season], skipped: [], watched });
        const done = progress(codes);
        expect(done.isFinished).toBe(true);
        expect(done.nextUp).toBeNull();
        const openAt = seed % airedCount;
        const missing = progress(
          codes.map((code, i) => (i === openAt ? 'S01E101' : code)),
        );
        expect(missing.isFinished).toBe(false);
        expect(missing.nextUp?.episodeNumber).toBe(aired[openAt]);
        expect(seasonBounds([season], 1).last).toBe(episodeNumbers.at(-1));
      },
    ),
    RUNS,
  );
});

describe('firstEpisodeNumbers (marking-48)', () => {
  it('starts every regular season at 1, or numbers them on without a gap or an overlap', () => {
    fc.assert(
      fc.property(scenario, ([seasons, last, next]) => {
        const firsts = firstEpisodeNumbers(seasons, { last, next });
        const regular = regularOf(seasons);
        expect(Object.keys(firsts).map(Number).sort()).toEqual(
          regular.map((season) => season.seasonNumber).sort(),
        );
        const perSeason = regular.every(
          (season) => firsts[season.seasonNumber] === 1,
        );
        if (!perSeason) {
          let first = 1;
          for (const season of regular) {
            expect(firsts[season.seasonNumber]).toBe(first);
            first += season.episodeCount;
          }
        }
      }),
      RUNS,
    );
  });

  it('reads the same in any order of the seasons, and specials never move a number', () => {
    fc.assert(
      fc.property(
        scenario,
        fc.integer({ max: 120, min: 1 }),
        ([seasons, last, next], special) => {
          const firsts = firstEpisodeNumbers(seasons, { last, next });
          expect(
            firstEpisodeNumbers([...seasons].reverse(), { last, next }),
          ).toEqual(firsts);
          // Without the specials' season, or with a special named instead
          expect(
            firstEpisodeNumbers(regularOf(seasons), { last, next }),
          ).toEqual(firsts);
          const named = { episodeNumber: special, seasonNumber: 0 };
          expect(firstEpisodeNumbers(seasons, { last, next: named })).toEqual(
            firstEpisodeNumbers(seasons, { last, next: null }),
          );
          expect(firstEpisodeNumbers(seasons, { last: named, next })).toEqual(
            firstEpisodeNumbers(seasons, { last: null, next }),
          );
        },
      ),
      RUNS,
    );
  });
});
