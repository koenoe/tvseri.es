import { describe, expect, it } from 'vitest';

import laneCount from './laneCount';

describe('laneCount', () => {
  it('counts every series in progress besides the Up next one', () => {
    expect(laneCount(1)).toBe(0);
    expect(laneCount(2)).toBe(1);
    expect(laneCount(4)).toBe(3);
    expect(laneCount(12)).toBe(11);
  });

  it('is never below none', () => {
    expect(laneCount(0)).toBe(0);
  });
});
