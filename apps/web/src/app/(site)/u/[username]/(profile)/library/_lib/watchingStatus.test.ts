import { describe, expect, it } from 'vitest';

import { watchingStatus } from './watchingStatus';

const rows = (
  counts: Readonly<{ all: number; snoozed: number; waiting: number }>,
  active: 'snoozed' | 'waiting' | null = null,
) => watchingStatus(counts, active).map((row) => [row.filter, row.count]);

describe('watchingStatus: Watching’s Status rows', () => {
  it('draws All and each filter with a count above 0', () => {
    expect(rows({ all: 9, snoozed: 2, waiting: 3 })).toEqual([
      [null, 9],
      ['waiting', 3],
      ['snoozed', 2],
    ]);
    expect(rows({ all: 9, snoozed: 2, waiting: 0 })).toEqual([
      [null, 9],
      ['snoozed', 2],
    ]);
  });

  it('has no rows, so no Status, with neither', () => {
    expect(rows({ all: 9, snoozed: 0, waiting: 0 })).toEqual([]);
  });

  it('keeps the picked row at 0, as the nav keeps its shelf', () => {
    expect(rows({ all: 9, snoozed: 0, waiting: 0 }, 'snoozed')).toEqual([
      [null, 9],
      ['snoozed', 0],
    ]);
  });
});
