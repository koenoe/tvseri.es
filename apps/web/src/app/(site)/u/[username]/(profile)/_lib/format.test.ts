import { describe, expect, it } from 'vitest';

import { formatWatchTime } from './format';

describe('durations', () => {
  it('time watched', () => {
    expect(formatWatchTime(230)).toBe('3h 50m');
    expect(formatWatchTime((5 * 24 + 1) * 60)).toBe('5d 1h');
    expect(formatWatchTime((22 * 24 + 9) * 60)).toBe('22d 9h');
    expect(formatWatchTime(3 * 24 * 60)).toBe('3d');
  });

  // 13d 22h 40m: this read 13d 22h beside Stats' 23h; both round with
  // `wholeHours` now (`stats/[year]/_lib/format.test.ts`)
  it('reads a year’s hours as Stats does', () => {
    expect(formatWatchTime(20_080)).toBe('13d 23h');
    expect(formatWatchTime(20_069)).toBe('13d 22h');
    expect(formatWatchTime(2 * 24 * 60 - 20)).toBe('2d');
  });
});
