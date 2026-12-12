import { describe, expect, it } from 'vitest';

import liveContinue from './liveContinue';

describe('liveContinue', () => {
  it('keeps the count and the lane before any mark', () => {
    expect(liveContinue(12, 8, 8)).toEqual({
      count: 12,
      hasLane: true,
      laneCount: 11,
      laneRows: 3,
    });
  });

  it('keeps the lane while undrawn shows remain in progress', () => {
    // 12 in progress, 8 drawn, 7 caught up here: one drawn, 5 in progress
    expect(liveContinue(12, 8, 1)).toEqual({
      count: 5,
      hasLane: true,
      laneCount: 4,
      laneRows: 0,
    });
  });

  it('drops the lane when the last other show leaves', () => {
    expect(liveContinue(2, 2, 1)).toEqual({
      count: 1,
      hasLane: false,
      laneCount: 0,
      laneRows: 0,
    });
  });

  it('counts the series besides the Up next one, and draws a row for each up to three', () => {
    expect(liveContinue(2, 2, 2)).toMatchObject({ laneCount: 1, laneRows: 1 });
    expect(liveContinue(3, 3, 3)).toMatchObject({ laneCount: 2, laneRows: 2 });
    expect(liveContinue(4, 4, 4)).toMatchObject({ laneCount: 3, laneRows: 3 });
    expect(liveContinue(9, 8, 8)).toMatchObject({ laneCount: 8, laneRows: 3 });
  });
});
