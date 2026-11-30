import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { looksWatched, type ShowPlay } from './looksWatched';

fc.configureGlobal({ numRuns: 300, seed: 20261130 });

/**
 * The rule written out again from its statement, episode by episode: an
 * unfinished regular play is suggested when no play of its episode finished
 * and a regular play of a later episode is strictly later in time; `after`
 * is the first such later episode in TMDB order.
 */
const expected = (plays: ReadonlyArray<ShowPlay>) => {
  const order = (play: ShowPlay) =>
    play.seasonNumber * 100_000 + play.episodeNumber;
  const regular = plays.filter((play) => play.seasonNumber > 0);
  const out = new Map<string, Readonly<{ e: number; s: number }>>();
  for (const play of regular) {
    if (play.finished) {
      continue;
    }
    const finishedElsewhere = regular.some(
      (other) => other.finished && order(other) === order(play),
    );
    if (finishedElsewhere) {
      continue;
    }
    let first: ShowPlay | null = null;
    for (const later of regular) {
      if (
        order(later) > order(play) &&
        later.watchedAt > play.watchedAt &&
        (first === null || order(later) < order(first))
      ) {
        first = later;
      }
    }
    if (first) {
      out.set(play.key, { e: first.episodeNumber, s: first.seasonNumber });
    }
  }
  return out;
};

const asMap = (result: ReturnType<typeof looksWatched>) =>
  new Map(
    result.map(({ after, key }) => [
      key,
      { e: after.episodeNumber, s: after.seasonNumber },
    ]),
  );

/** One show's plays: a few seasons (0 = specials) and episodes, so they collide */
const playsArb = fc
  .uniqueArray(
    fc.record({
      episodeNumber: fc.integer({ max: 5, min: 1 }),
      finished: fc.boolean(),
      key: fc.string({ maxLength: 4, minLength: 1 }),
      seasonNumber: fc.integer({ max: 3, min: 0 }),
      watchedAt: fc.integer({ max: 20, min: 0 }),
    }),
    { maxLength: 12, selector: (play) => play.key },
  )
  .map((plays): ReadonlyArray<ShowPlay> => plays);

describe('looksWatched (property)', () => {
  it('suggests exactly the plays the rule names, with the nearest later episode', () => {
    fc.assert(
      fc.property(playsArb, (plays) => {
        expect(asMap(looksWatched(plays))).toEqual(expected(plays));
      }),
    );
  });

  it('gives the same answer for any order of its plays', () => {
    fc.assert(
      fc.property(
        playsArb.chain((plays) =>
          fc.tuple(
            fc.constant(plays),
            fc.shuffledSubarray([...plays], {
              maxLength: plays.length,
              minLength: plays.length,
            }),
          ),
        ),
        ([plays, shuffled]) => {
          expect(asMap(looksWatched(shuffled))).toEqual(
            asMap(looksWatched(plays)),
          );
        },
      ),
    );
  });

  it('never suggests a special, nor names one as the later episode', () => {
    fc.assert(
      fc.property(playsArb, (plays) => {
        const specials = new Set(
          plays.filter((play) => play.seasonNumber === 0).map(({ key }) => key),
        );
        for (const { after, key } of looksWatched(plays)) {
          expect(specials.has(key)).toBe(false);
          expect(after.seasonNumber).toBeGreaterThan(0);
        }
      }),
    );
  });
});
