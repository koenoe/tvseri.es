import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { NEST_SHARE } from './layout';
import { placeWalls, WALL_SHAPES } from './places';

const picks = fc.array(
  fc.record({ minutes: fc.integer({ max: 6000, min: 60 }) }),
  {
    maxLength: 4,
    minLength: 3,
  },
);
const walls = fc
  .tuple(picks, picks, picks, picks)
  .map(([tonight, weekend, month, season]) => [
    { key: 'tonight', picks: tonight } as const,
    { key: 'weekend', picks: weekend } as const,
    { key: 'month', picks: month } as const,
    { key: 'season', picks: season } as const,
  ]);

/** A picture's share of the wall, from its insets */
const areaOf = (inset: string) => {
  const [top = 0, right = 0, bottom = 0, left = 0] = inset
    .split(' ')
    .map((side) => Number.parseFloat(side) / 100);
  return (1 - top - bottom) * (1 - left - right);
};

describe('placeWalls', () => {
  it('gives every picture its share of the time in every shape, and the shorter wall its corner', () => {
    fc.assert(
      fc.property(walls, (input) => {
        const { nests, placed } = placeWalls(input);
        const nest = nests as Record<string, number>;
        for (const [level, { tiles, wall }] of placed.entries()) {
          const total = wall.picks.reduce(
            (sum, { minutes }) => sum + minutes,
            0,
          );
          for (const shape of Object.keys(WALL_SHAPES)) {
            const corner =
              level === 0
                ? 0
                : (nest[`--${shape}w${level}`] ?? 0) *
                  (nest[`--${shape}h${level}`] ?? 0);
            expect(corner).toBeCloseTo(level === 0 ? 0 : NEST_SHARE, 3);
            for (const [index, { style }] of tiles.entries()) {
              const inset = (style as Record<string, string>)[`--${shape}`];
              expect(areaOf(inset ?? '')).toBeCloseTo(
                ((wall.picks[index]?.minutes ?? 0) / total) * (1 - corner),
                3,
              );
            }
          }
        }
      }),
    );
  });
});
