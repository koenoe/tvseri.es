import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { layoutWall, NEST_SHARE, type WallBox } from './layout';

/**
 * Seam: `layoutWall`, the one function the web and the app (through
 * `contract/rules/binge-wall/layout.json`) place the wall's pictures with
 */

const BOX = { height: 560, width: 1220 };
const area = (box: WallBox) => box.width * box.height;
const close = (a: number, b: number) => Math.abs(a - b) < 0.01;

const overlap = (a: WallBox, b: WallBox) =>
  Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));

describe('layoutWall', () => {
  it('halves a wall between two equal series, side by side when it is wide', () => {
    expect(layoutWall([60, 60], { height: 100, width: 200 }, false)).toEqual({
      nest: null,
      tiles: [
        { height: 100, index: 0, width: 100, x: 0, y: 0 },
        { height: 100, index: 1, width: 100, x: 100, y: 0 },
      ],
    });
  });

  it('gives the longest series the first place, whatever their order', () => {
    const { tiles } = layoutWall([132, 324, 156], BOX, false);
    expect(tiles.map((tile) => tile.index)).toEqual([1, 2, 0]);
    expect(tiles[0]).toMatchObject({ height: 560, x: 0, y: 0 });
  });

  it('keeps the shorter wall whole in the bottom left corner', () => {
    const { nest } = layoutWall([492, 474, 462, 390], BOX, true);
    expect(nest).not.toBeNull();
    expect(nest?.x).toBe(0);
    expect((nest?.y ?? 0) + (nest?.height ?? 0)).toBeCloseTo(BOX.height);
  });

  it('property: no sliver on a phone, where a poster would run out halfway down', () => {
    const phone = { height: 580, width: 326 };
    fc.assert(
      fc.property(
        // a weekend's hours, the wall Home opens on
        fc.array(fc.integer({ max: 660, min: 400 }), {
          maxLength: 4,
          minLength: 4,
        }),
        (values) => {
          const { tiles } = layoutWall(values, phone, true);
          for (const tile of tiles) {
            expect(tile.width / tile.height).toBeGreaterThan(0.45);
          }
        },
      ),
      { numRuns: 300, seed: 20261223 },
    );
  });

  it('has no room to nest beside a single series', () => {
    expect(layoutWall([60], BOX, true).nest).toBeNull();
    expect(layoutWall([], BOX, true)).toEqual({ nest: null, tiles: [] });
  });

  it('property: tiles and the nested wall fill the box, never overlap, and each is as big as its time', () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ max: 4800, min: 60 }), {
          maxLength: 4,
          minLength: 2,
        }),
        fc.integer({ max: 1300, min: 300 }),
        fc.integer({ max: 720, min: 380 }),
        fc.boolean(),
        (values, width, height, nested) => {
          const { nest, tiles } = layoutWall(values, { height, width }, nested);
          const boxes = nest ? [...tiles, nest] : [...tiles];
          expect(tiles.map((tile) => tile.index).sort()).toEqual(
            values.map((_, index) => index),
          );
          expect(nest !== null).toBe(nested);

          const whole = width * height;
          const filled = boxes.reduce((sum, box) => sum + area(box), 0);
          expect(close(filled / whole, 1)).toBe(true);
          for (const [i, box] of boxes.entries()) {
            expect(box.x).toBeGreaterThanOrEqual(-0.01);
            expect(box.y).toBeGreaterThanOrEqual(-0.01);
            expect(box.x + box.width).toBeLessThanOrEqual(width + 0.01);
            expect(box.y + box.height).toBeLessThanOrEqual(height + 0.01);
            for (const other of boxes.slice(i + 1)) {
              expect(overlap(box, other)).toBeLessThan(1);
            }
          }

          const own = nested ? 1 - NEST_SHARE : 1;
          const total = values.reduce((sum, value) => sum + value, 0);
          for (const tile of tiles) {
            const share = ((values[tile.index] ?? 0) / total) * own;
            expect(close(area(tile) / whole, share)).toBe(true);
          }
          if (nest) {
            expect(close(area(nest) / whole, NEST_SHARE)).toBe(true);
          }
        },
      ),
      { numRuns: 300, seed: 20261223 },
    );
  });
});
