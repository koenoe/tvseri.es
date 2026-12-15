import { describe, expect, it } from 'vitest';

import { laneStretches } from './continueLayout';

describe('the In progress lane beside the Up next tile', () => {
  // 14 Dec 2026 (#1018): three rows end with the tile; fewer stop at their last
  it('is the tile’s height at three rows, as tall as its rows below that', () => {
    expect([1, 2, 3].map(laneStretches)).toEqual([false, false, true]);
  });
});
