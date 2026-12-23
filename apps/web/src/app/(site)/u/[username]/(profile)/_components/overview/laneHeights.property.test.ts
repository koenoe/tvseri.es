import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  laneGap,
  placeVisitorLanes,
  VISITOR_BUSY,
  VISITOR_LANES,
  visitorLanesOf,
} from '@/lib/profile/lanePlacement';
import { visitorLaneBlocks } from './laneHeights';

const RUNS = { numRuns: 500, seed: 20261223 };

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
