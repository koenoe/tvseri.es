import {
  BINGE_WALL_KEYS,
  type BingePick,
  type BingeWall,
  type BingeWallKey,
} from '@tvseri.es/schemas';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { composeBingeWalls, type WallRules } from './compose';

/**
 * Seam: `composeBingeWalls`, the one place that says what is on the wall,
 * for everyone and for a member, on the web and in the app
 */

const pick = (id: number, own: BingePick['own'] = null): BingePick => ({
  covers: { kind: own === 'watching' ? 'rest' : 'season', season: 1 },
  episodes: 8,
  minutes: 400,
  own,
  series: {
    backdropColor: '#000000',
    backdropImage: 'b',
    genres: [],
    id,
    posterImage: 'p',
    slug: `show-${id}`,
    title: `Show ${id}`,
  },
});

const wall = (
  key: BingeWallKey,
  ids: ReadonlyArray<number>,
  own: BingePick['own'] = null,
): BingeWall => ({ key, picks: ids.map((id) => pick(id, own)) });

const NO_RULES: WallRules = {
  claimed: new Set(),
  leaveOut: () => false,
  saved: () => false,
};

const idsOf = (walls: ReadonlyArray<BingeWall>) =>
  Object.fromEntries(
    walls.map(({ key, picks }) => [key, picks.map((each) => each.series.id)]),
  );

describe('composeBingeWalls', () => {
  it('draws three for tonight and four for the rest, shortest wall first', () => {
    const walls = composeBingeWalls(
      [],
      [
        wall('season', [31, 32, 33, 34, 35]),
        wall('tonight', [1, 2, 3, 4, 5]),
        wall('month', [21, 22, 23, 24, 25]),
        wall('weekend', [11, 12, 13, 14, 15]),
      ],
      NO_RULES,
    );
    expect(walls.map(({ key }) => key)).toEqual(BINGE_WALL_KEYS);
    expect(idsOf(walls)).toEqual({
      month: [21, 22, 23, 24],
      season: [31, 32, 33, 34],
      tonight: [1, 2, 3],
      weekend: [11, 12, 13, 14],
    });
  });

  it('gives a series that fits two walls one place, the wall with fewer to choose from', () => {
    const walls = composeBingeWalls(
      [],
      [wall('weekend', [1, 2, 3, 4, 5, 6]), wall('season', [1, 2, 3])],
      NO_RULES,
    );
    expect(idsOf(walls)).toEqual({ season: [1, 2, 3], weekend: [4, 5, 6] });
  });

  it('puts the member’s own first and fills up with everyone’s', () => {
    const walls = composeBingeWalls(
      [wall('tonight', [90], 'watching'), wall('weekend', [91], 'watchlist')],
      [wall('tonight', [1, 2, 3]), wall('weekend', [11, 12, 13, 91])],
      NO_RULES,
    );
    expect(idsOf(walls)).toEqual({
      tonight: [90, 1, 2],
      weekend: [91, 11, 12, 13],
    });
  });

  it('gives way to the rows above, except for a series the member is in', () => {
    const walls = composeBingeWalls(
      [wall('tonight', [90], 'watching'), wall('tonight', [91], 'watchlist')],
      [wall('tonight', [1, 2, 3, 4]), wall('weekend', [11, 12, 13])],
      { ...NO_RULES, claimed: new Set([1, 90, 91]) },
    );
    expect(idsOf(walls).tonight).toEqual([90, 2, 3]);
  });

  it('offers a member nothing they started or finished, and marks what they saved', () => {
    const [tonight] = composeBingeWalls(
      [],
      [wall('tonight', [1, 2, 3, 4]), wall('weekend', [11, 12, 13])],
      { ...NO_RULES, leaveOut: (id) => id === 1, saved: (id) => id === 3 },
    );
    expect(tonight?.picks.map(({ own, series }) => [series.id, own])).toEqual([
      [2, null],
      [3, 'watchlist'],
      [4, null],
    ]);
  });

  it('leaves out a wall short of three, and draws none when one is left', () => {
    const shared = [
      wall('tonight', [1, 2]),
      wall('weekend', [11, 12, 13]),
      wall('month', [21, 22, 23]),
    ];
    expect(Object.keys(idsOf(composeBingeWalls([], shared, NO_RULES)))).toEqual(
      ['weekend', 'month'],
    );
    expect(composeBingeWalls([], shared.slice(0, 2), NO_RULES)).toEqual([]);
  });

  it('property: whatever the lists and the page above, each wall is full enough, no series is up twice, and none was out of bounds', () => {
    const ids = fc.uniqueArray(fc.integer({ max: 40, min: 1 }), {
      maxLength: 10,
    });
    const wallsArb = (own: BingePick['own']) =>
      fc
        .tuple(ids, ids, ids, ids)
        .map((lists) =>
          BINGE_WALL_KEYS.map((key, i) => wall(key, lists[i] ?? [], own)),
        );
    fc.assert(
      fc.property(
        wallsArb('watching'),
        wallsArb('watchlist'),
        wallsArb(null),
        ids,
        ids,
        (watching, watchlist, shared, claimed, seen) => {
          const rules = {
            claimed: new Set(claimed),
            leaveOut: (id: number) => seen.includes(id),
            saved: () => false,
          };
          const mine = [...watching, ...watchlist];
          const walls = composeBingeWalls(mine, shared, rules);
          expect(walls.length).not.toBe(1);
          const drawn = walls.flatMap(({ picks }) => picks);
          expect(new Set(drawn.map(({ series }) => series.id)).size).toBe(
            drawn.length,
          );
          for (const { key, picks } of walls) {
            expect(picks.length).toBeGreaterThanOrEqual(3);
            expect(picks.length).toBeLessThanOrEqual(key === 'tonight' ? 3 : 4);
            // the member's own first
            const firstShared = picks.findIndex(({ own }) => own === null);
            if (firstShared >= 0) {
              expect(
                picks.slice(firstShared).every(({ own }) => own === null),
              ).toBe(true);
            }
          }
          for (const { own, series } of drawn) {
            if (own !== 'watching') {
              expect(rules.claimed.has(series.id)).toBe(false);
            }
            if (own === null) {
              expect(rules.leaveOut(series.id)).toBe(false);
            }
          }
        },
      ),
      { numRuns: 400, seed: 20261223 },
    );
  });
});
