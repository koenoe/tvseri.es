import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { visitorLaneBlocks } from './laneHeights';
import {
  type LaneBlock,
  laneGap,
  OWNER_BUSY,
  OWNER_LANES,
  type OwnerLane,
  ownerLanesOf,
  placeOwnerLanes,
  placeVisitorLanes,
  VISITOR_BUSY,
  VISITOR_LANES,
  visitorLanesOf,
} from './lanePlacement';

/** Every mix of full and empty blocks, at any height each can have */
const blocksArb: fc.Arbitrary<ReadonlyArray<LaneBlock<OwnerLane>>> = fc.tuple(
  ...OWNER_LANES.map((name) =>
    fc.oneof(
      fc.record({
        empty: fc.constant(true),
        height: fc.constantFrom(102, 126),
        name: fc.constant(name),
      }),
      fc.record({
        empty: fc.constant(false),
        height: fc.integer({ max: 700, min: 166 }),
        name: fc.constant(name),
      }),
    ),
  ),
);

/** Blocks of these heights in page order; a 0 is an empty one, one line tall */
const ownerBlocks = (heights: ReadonlyArray<number>) =>
  OWNER_LANES.map((name, index) => {
    const height = heights[index] ?? 0;
    return { empty: height === 0, height: height || 102, name };
  });

const placed = (blocks: ReadonlyArray<LaneBlock<OwnerLane>>) =>
  ownerLanesOf(placeOwnerLanes(blocks), blocks);

const RUNS = { numRuns: 500, seed: 20261223 };

describe('the owner’s two lanes', () => {
  it('show every block once, the full ones in order and the empty ones under them', () => {
    fc.assert(
      fc.property(blocksArb, (blocks) => {
        const lanes = placed(blocks);
        const all = lanes.flat();
        expect([...all].sort()).toEqual([...OWNER_LANES].sort());
        const isFull = (name: OwnerLane) =>
          blocks.some((block) => block.name === name && !block.empty);
        expect(all.filter(isFull)).toEqual(OWNER_LANES.filter(isFull));
        for (const lane of lanes) {
          expect(lane.slice(lane.filter(isFull).length).some(isFull)).toBe(
            false,
          );
        }
      }),
      RUNS,
    );
  });

  it('end no more than one empty block apart, unless no cut of the full ones does better', () => {
    fc.assert(
      fc.property(blocksArb, (blocks) => {
        const lanes = placed(blocks);
        const gap = laneGap(lanes, blocks);
        const full = blocks.flatMap((b) => (b.empty ? [] : [b.name]));
        const empty = blocks.flatMap((b) => (b.empty ? [b.name] : []));
        const oneEmpty = 126 + 20;
        // every way to cut the full ones, all of the empty ones on either side
        const cuts = full.flatMap((_, at) => [
          [[...full.slice(0, at), ...empty], full.slice(at)] as const,
          [full.slice(0, at), [...full.slice(at), ...empty]] as const,
        ]);
        const best = Math.min(...cuts.map((cut) => laneGap(cut, blocks)));
        expect(gap <= oneEmpty || gap <= best).toBe(true);
        // and never worse than the fixed three and three
        const fixed = [OWNER_LANES.slice(0, 3), OWNER_LANES.slice(3)] as const;
        expect(gap).toBeLessThanOrEqual(laneGap(fixed, blocks));
      }),
      RUNS,
    );
  });

  // the owner's profile, 23 Dec: three empty blocks filled the left lane and
  // everything with something in it stood in the right one, twice as long
  it('leave no hole beside three empty blocks', () => {
    const blocks = ownerBlocks([0, 0, 0, 210, 246, 626]);
    const [left, right] = placed(blocks);
    expect(laneGap([left, right], blocks)).toBeLessThan(126);
    expect(left.slice(0, 2)).toEqual(['out-now', 'catching-up']);
    expect(right[0]).toBe('coming-up');
  });

  it('open the first lane with the only block that has something in it', () => {
    const blocks = ownerBlocks([0, 0, 0, 0, 214, 0]);
    expect(placed(blocks)[0][0]).toBe('catching-up');
    expect(laneGap(placed(blocks), blocks)).toBeLessThan(126);
  });

  it('stay three and three on a busy profile, as the placeholder draws them, and on one with nothing yet', () => {
    const busy = ownerBlocks([352, 494, 600, 274, 310, 626]);
    expect(placeOwnerLanes(busy)).toEqual(OWNER_BUSY);
    expect(placed(ownerBlocks([]))).toEqual([
      OWNER_LANES.slice(0, 3),
      OWNER_LANES.slice(3),
    ]);
  });
});

describe('a visitor’s two lanes', () => {
  const rowsArb = fc.record({
    also: fc.nat(6),
    both: fc.nat(12),
    split: fc.nat(2),
    username: fc.string({ maxLength: 33, minLength: 2 }),
  });

  it('are as even as three blocks allow', () => {
    fc.assert(
      fc.property(rowsArb, (rows) => {
        const blocks = visitorLaneBlocks(rows);
        const gap = laneGap(visitorLanesOf(placeVisitorLanes(blocks)), blocks);
        for (const alone of VISITOR_LANES) {
          expect(gap).toBeLessThanOrEqual(
            laneGap(visitorLanesOf(alone), blocks),
          );
        }
      }),
      RUNS,
    );
  });

  it('put Also watching beside the other two when little is shared, and keep the placeholder’s when it is busy', () => {
    const username = 'alex';
    const quiet = visitorLaneBlocks({ also: 2, both: 1, split: 1, username });
    expect(placeVisitorLanes(quiet)).toBe('also-watching');
    const busy = visitorLaneBlocks({ also: 4, both: 9, split: 2, username });
    expect(placeVisitorLanes(busy)).toBe(VISITOR_BUSY);
  });
});
