import { describe, expect, it } from 'vitest';

import { formatWatchTime } from '../(profile)/_lib/format';
import { formatStatsRuntime } from '../stats/[year]/_lib/format';

// 13 days, 22 hours and 40 minutes: Overview's "2026 so far" and the Stats
// tile read the same year's minutes
const YEAR = 20_080;

describe('a year’s watch time on Overview and on Stats', () => {
  it('reads the same hours on both, each in its own words', () => {
    expect(formatWatchTime(YEAR)).toBe('13d 23h');
    expect(formatStatsRuntime(YEAR)).toBe('1w 6d 23h');
  });

  it('rounds half an hour up and less down, on both', () => {
    expect(formatWatchTime(20_070)).toBe('13d 23h');
    expect(formatStatsRuntime(20_070)).toBe('1w 6d 23h');
    expect(formatWatchTime(20_069)).toBe('13d 22h');
    expect(formatStatsRuntime(20_069)).toBe('1w 6d 22h');
  });

  it('carries a rounded hour into the next day', () => {
    expect(formatWatchTime(2 * 24 * 60 - 20)).toBe('2d');
    expect(formatStatsRuntime(2 * 24 * 60 - 20)).toBe('2d');
  });
});
