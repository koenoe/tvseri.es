import { episodeCode } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { decideListState } from './state';

fc.configureGlobal({ numRuns: 400, seed: 20261130 });

type Season = Readonly<{
  seasonNumber: number;
  numberOfAiredEpisodes: number;
  firstEpisodeNumber?: number;
}>;

/**
 * A show's regular seasons (1..n) with how many aired, each numbered from 1
 * or on across seasons (TMDB: S2 = E33-E53), sometimes with a specials
 * season that has aired too
 */
const show = fc
  .record({
    aired: fc.array(fc.integer({ max: 6, min: 0 }), {
      maxLength: 4,
      minLength: 0,
    }),
    numberedOn: fc.boolean(),
    specials: fc.integer({ max: 3, min: 0 }),
  })
  .map(({ aired, numberedOn, specials }) => {
    let first = 1;
    const regular: Season[] = aired.map((count, index) => {
      const season = {
        numberOfAiredEpisodes: count,
        seasonNumber: index + 1,
        ...(numberedOn && { firstEpisodeNumber: first }),
      };
      // Numbered on: the next season starts after this one's episodes,
      // including some that haven't aired yet
      first += count + 2;
      return season;
    });
    return specials > 0
      ? [{ numberOfAiredEpisodes: specials, seasonNumber: 0 }, ...regular]
      : regular;
  });

/** The aired regular episodes, independently of the rule under test */
const airedCodes = (seasons: ReadonlyArray<Season>) =>
  seasons
    .filter(({ seasonNumber }) => seasonNumber > 0)
    .flatMap((season) =>
      Array.from({ length: season.numberOfAiredEpisodes }, (_, index) =>
        episodeCode({
          episodeNumber: (season.firstEpisodeNumber ?? 1) + index,
          seasonNumber: season.seasonNumber,
        }),
      ),
    );

/** Codes that are never an aired regular episode of `seasons` */
const outsideCodes = (seasons: ReadonlyArray<Season>) =>
  seasons.flatMap((season) => {
    const first = season.firstEpisodeNumber ?? 1;
    return [
      // unaired episodes of the season, or specials
      episodeCode({
        episodeNumber: first + season.numberOfAiredEpisodes,
        seasonNumber: season.seasonNumber,
      }),
      episodeCode({
        episodeNumber: first + season.numberOfAiredEpisodes + 1,
        seasonNumber: season.seasonNumber,
      }),
      // numbered on: E01 of a later season isn't one of its episodes
      ...(first > 1
        ? [episodeCode({ episodeNumber: 1, seasonNumber: season.seasonNumber })]
        : []),
      ...(season.seasonNumber === 0
        ? Array.from({ length: season.numberOfAiredEpisodes }, (_, index) =>
            episodeCode({ episodeNumber: index + 1, seasonNumber: 0 }),
          )
        : []),
    ];
  });

/** A made-up season TMDB doesn't list */
const MADE_UP = ['S09E01', 'S42E07'];

const subsetOf = (codes: ReadonlyArray<string>) =>
  codes.length === 0 ? fc.constant<string[]>([]) : fc.subarray([...codes]);

/** A show and its marks: any aired episodes and any codes outside them */
const marked = show.chain((seasons) => {
  const aired = airedCodes(seasons);
  const outside = [...new Set([...outsideCodes(seasons), ...MADE_UP])].filter(
    (code) => !aired.includes(code),
  );
  return fc.record({
    aired: fc.constant(aired),
    // Biased towards everything aired watched, so Finished comes up
    allAiredWatched: fc.boolean(),
    outside: fc.constant(outside),
    seasons: fc.constant(seasons),
    skippedAired: subsetOf(aired),
    skippedOutside: subsetOf(outside),
    watchedAired: subsetOf(aired),
    watchedOutside: subsetOf(outside),
  });
});

const isRegular = (code: string) => !code.startsWith('S00');

describe('decideListState (lists-3)', () => {
  it('is Finished exactly when a regular episode is watched and no aired one is open; rows outside the aired episodes never close one', () => {
    fc.assert(
      fc.property(marked, (input) => {
        const watchedAired = input.allAiredWatched
          ? input.aired
          : input.watchedAired;
        const watched = [...watchedAired, ...input.watchedOutside];
        const skipped = [...input.skippedAired, ...input.skippedOutside];
        const done = new Set([...watchedAired, ...input.skippedAired]);
        const started = watched.some(isRegular);
        const somethingAired = input.aired.length > 0;
        const noneOpen = input.aired.every((code) => done.has(code));

        const expected =
          !started || !somethingAired
            ? 'none'
            : noneOpen
              ? 'watched'
              : 'in_progress';
        expect(
          decideListState({ seasons: input.seasons, skipped, watched }),
        ).toBe(expected);
      }),
    );
  });

  it('watching another aired episode never moves a Finished show', () => {
    fc.assert(
      fc.property(
        marked.filter(
          ({ aired, skippedAired }) => skippedAired.length < aired.length,
        ),
        fc.nat(),
        (input, pick) => {
          // Finished: every aired episode watched or skipped, one watched
          const watched = [
            ...input.aired.filter((code) => !input.skippedAired.includes(code)),
            ...input.watchedOutside,
          ];
          const skipped = [...input.skippedAired, ...input.skippedOutside];
          expect(
            decideListState({ seasons: input.seasons, skipped, watched }),
          ).toBe('watched');
          const next = input.aired[pick % input.aired.length]!;
          expect(
            decideListState({
              seasons: input.seasons,
              skipped,
              watched: [...watched, next],
            }),
          ).toBe('watched');
        },
      ),
    );
  });
});
