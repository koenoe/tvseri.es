import { describe, expect, it } from 'vitest';

import { calculateMetrics } from './calculations';

const watch = (iso: string) => ({
  runtime: 30,
  seriesId: 1,
  watchedAt: Date.parse(iso),
});

describe('calculateMetrics', () => {
  it('counts the streak and the average per day in local days of the local year', () => {
    // 01:00 on 2 January in Auckland, still the 1st in UTC
    const now = Date.parse('2026-01-01T12:00:00Z');
    const metrics = calculateMetrics(
      [
        // 09:00 on 1 January in Auckland (31 December in UTC)
        watch('2025-12-31T20:00:00Z'),
        // 00:00 on 2 January in Auckland
        watch('2026-01-01T11:00:00Z'),
      ],
      2026,
      'Pacific/Auckland',
      now,
    );

    // Two local days so far, one watch on each, in a row
    expect(metrics).toMatchObject({ avgPerDay: 1, longestStreak: 2 });
  });
});
