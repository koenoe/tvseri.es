import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  EPISODE_SK,
  episodeIndexSk,
  episodeSk,
  seasonIndexPrefix,
  seriesSkRange,
} from './keys';

fc.configureGlobal({ numRuns: 500, seed: 20261130 });

const seriesId = fc.integer({ max: 2_000_000_000, min: 1 });
// Seasons numbered by year (TMDB does that for daily and annual shows) and
// soaps past episode 10,000 are real: no schema bounds either, not even
// episode 1 as a floor
const season = fc.integer({ max: 2100, min: 0 });
const episode = fc.integer({ max: 12_000, min: 0 });

describe('Watched sort keys (counters-6)', () => {
  it('every episode sort key parses back to its series, season and episode', () => {
    fc.assert(
      fc.property(seriesId, season, episode, (id, s, e) => {
        const match = EPISODE_SK.exec(episodeSk(id, s, e));
        expect(match?.slice(1, 4).map(Number)).toEqual([id, s, e]);
      }),
    );
  });

  it("a season's gsi1 prefix matches only that season's episodes", () => {
    // Two seasons drawn alone rarely share digits: half the pairs are a
    // season and one that starts with its digits (100 and 1000-1009)
    const seasonPair = fc.oneof(
      fc.tuple(season, season),
      fc
        .tuple(fc.integer({ max: 210, min: 0 }), fc.integer({ max: 9, min: 0 }))
        .map(([s, digit]) => [s, s * 10 + digit] as const),
    );
    fc.assert(
      fc.property(seasonPair, episode, ([s, other], e) => {
        expect(episodeIndexSk(other, e).startsWith(seasonIndexPrefix(s))).toBe(
          s === other,
        );
      }),
    );
  });

  it("a show's range holds its regular episodes, and its specials only from season 0", () => {
    // The range ends at `S999#E999`, a string bound: season 999's E9990 to
    // E9999 (and seasons from 9990) sort past it. No show has those
    fc.assert(
      fc.property(seriesId, season, episode, (id, s, e) => {
        fc.pre(!(s === 999 && e >= 9990 && e <= 9999));
        const sk = episodeSk(id, s, e);
        const within = ({ from, to }: Readonly<{ from: string; to: string }>) =>
          sk >= from && sk <= to;
        expect(within(seriesSkRange(id, 0))).toBe(true);
        expect(within(seriesSkRange(id, 1))).toBe(s >= 1);
      }),
    );
  });
});
