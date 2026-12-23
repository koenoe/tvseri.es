import { describe, expect, it } from 'vitest';

import { restingWall, wallForKey, withGive } from './zoomSteps';

const LAST = 3;

describe('restingWall', () => {
  it('settles on the nearest wall, a flick on the next one at most', () => {
    expect(restingWall(1.4, 0, LAST)).toBe(1);
    expect(restingWall(1.1, 3, LAST)).toBe(2);
    expect(restingWall(1, 50, LAST)).toBe(1);
    expect(restingWall(1.2, -50, LAST)).toBe(1);
    expect(restingWall(9, 50, LAST)).toBe(LAST);
    expect(restingWall(-2, 0, LAST)).toBe(0);
  });
});

describe('withGive', () => {
  it('follows between the ends and is held back past them', () => {
    expect(withGive(1.3, LAST)).toBe(1.3);
    expect(withGive(-1, LAST)).toBeCloseTo(-0.3);
    expect(withGive(4, LAST)).toBeCloseTo(3.3);
  });
});

describe('wallForKey', () => {
  it('steps, jumps to the ends and stays within them', () => {
    expect(wallForKey('ArrowRight', 1, LAST)).toBe(2);
    expect(wallForKey('ArrowUp', LAST, LAST)).toBe(LAST);
    expect(wallForKey('ArrowLeft', 0, LAST)).toBe(0);
    expect(wallForKey('Home', 2, LAST)).toBe(0);
    expect(wallForKey('End', 0, LAST)).toBe(LAST);
    expect(wallForKey('Tab', 1, LAST)).toBeNull();
  });
});
