import { describe, expect, it } from 'vitest';

import { watchingChips } from './watchingChips';

const chips = (
  counts: Readonly<{ all: number; snoozed: number; waiting: number }>,
  active: 'snoozed' | 'waiting' | null = null,
) => watchingChips(counts, active).map((chip) => [chip.filter, chip.count]);

describe('watchingChips: Watching’s filter row', () => {
  it('draws All and each filter with a count above 0', () => {
    expect(chips({ all: 9, snoozed: 2, waiting: 3 })).toEqual([
      [null, 9],
      ['waiting', 3],
      ['snoozed', 2],
    ]);
    expect(chips({ all: 9, snoozed: 2, waiting: 0 })).toEqual([
      [null, 9],
      ['snoozed', 2],
    ]);
  });

  it('draws no row with neither', () => {
    expect(chips({ all: 9, snoozed: 0, waiting: 0 })).toEqual([]);
  });

  it('keeps the chip on screen at 0, as the nav keeps its shelf', () => {
    expect(chips({ all: 9, snoozed: 0, waiting: 0 }, 'snoozed')).toEqual([
      [null, 9],
      ['snoozed', 0],
    ]);
  });
});
