import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  BUSY_PLACEMENT,
  LANE_ORDER,
  type LaneName,
  type LaneRows,
  laneHeight,
  laneLength,
  lanesOf,
  placeLanes,
} from './lanePlacement';

/** Every block full or empty, half of the time each */
const some = (max: number) =>
  fc.oneof(fc.constant(0), fc.integer({ max, min: 1 }));
const rowsArb: fc.Arbitrary<LaneRows> = fc.record({
  'almost-done': some(6),
  'catching-up': some(6),
  'coming-up': some(9),
  'out-now': some(6),
  paused: some(9),
  'season-ledger': some(4),
});

const NONE: LaneRows = {
  'almost-done': 0,
  'catching-up': 0,
  'coming-up': 0,
  'out-now': 0,
  paused: 0,
  'season-ledger': 0,
};

const apart = (
  lanes: readonly [ReadonlyArray<LaneName>, ReadonlyArray<LaneName>],
  rows: LaneRows,
) => {
  const [left, right] = lanes.map((names) =>
    laneLength(names.map((name) => laneHeight(name, rows[name]))),
  ) as [number, number];
  return Math.abs(left - right);
};
const placed = (rows: LaneRows) => lanesOf(placeLanes(rows), rows);
/** The six where they always stood */
const threeAndThree = [LANE_ORDER.slice(0, 3), LANE_ORDER.slice(3)] as const;

describe('the overview’s two lanes', () => {
  it('show every block once, the full ones in order and the empty ones under them', () => {
    fc.assert(
      fc.property(rowsArb, (rows) => {
        const lanes = placed(rows);
        const all = lanes.flat();
        expect([...all].sort()).toEqual([...LANE_ORDER].sort());
        const full = (name: LaneName) => rows[name] > 0;
        expect(all.filter(full)).toEqual(LANE_ORDER.filter(full));
        for (const lane of lanes) {
          expect(lane.slice(lane.filter(full).length).some(full)).toBe(false);
        }
      }),
      { numRuns: 500, seed: 20261223 },
    );
  });

  it('end no further apart than their tallest block, and never further than three and three did', () => {
    fc.assert(
      fc.property(rowsArb, (rows) => {
        const gap = apart(placed(rows), rows);
        const tallest = Math.max(
          ...LANE_ORDER.map((name) => laneHeight(name, rows[name])),
        );
        expect(gap).toBeLessThanOrEqual(tallest + 20);
        expect(gap).toBeLessThanOrEqual(apart(threeAndThree, rows));
      }),
      { numRuns: 500, seed: 20261223 },
    );
  });

  // the owner's profile, 23 Dec: three empty blocks filled the left lane and
  // everything with something in it stood in the right one, twice as long
  it('leave no hole beside three empty blocks', () => {
    const rows = { ...NONE, 'catching-up': 2, 'coming-up': 5, 'out-now': 2 };
    expect(apart(threeAndThree, rows)).toBeGreaterThan(800);
    expect(apart(placed(rows), rows)).toBeLessThan(110);
    expect(placed(rows)[0].slice(0, 2)).toEqual(['out-now', 'catching-up']);
    expect(placed(rows)[1][0]).toBe('coming-up');
  });

  it('open the first lane with the only block that has something in it', () => {
    const [first] = placed({ ...NONE, 'catching-up': 1 });
    expect(first[0]).toBe('catching-up');
  });

  it('stay three and three on a busy profile, as the placeholder draws them, and on one with nothing yet', () => {
    const busy = {
      'almost-done': 3,
      'catching-up': 4,
      'coming-up': 6,
      'out-now': 3,
      paused: 5,
      'season-ledger': 2,
    };
    expect(placeLanes(busy)).toEqual(BUSY_PLACEMENT);
    expect(placed(NONE)).toEqual(threeAndThree);
  });
});
