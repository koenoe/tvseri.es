import { describe, expect, it } from 'vitest';

import { releaseOut } from './releaseOut';

const first = (out: number, total: number) => ({
  episodes: { out, total },
  seasonNumber: 1,
});

describe('releaseOut', () => {
  it('says how much of a new series is out', () => {
    expect(releaseOut(first(2, 8))).toBe('2 of 8 out');
    expect(releaseOut(first(1, 30))).toBe('1 of 30 out');
  });

  it('says when all of it is', () => {
    expect(releaseOut(first(8, 8))).toBe('All 8 out');
  });

  it('says nothing of a season of one: "All 1 out" is no news', () => {
    expect(releaseOut(first(1, 1))).toBe('');
  });

  it('names the season of a series that returns, however much is out', () => {
    expect(releaseOut({ seasonNumber: 3 })).toBe('Season 3');
    expect(releaseOut({ ...first(2, 8), seasonNumber: 3 })).toBe('Season 3');
  });

  it('says nothing without a count (an answer from before it had one)', () => {
    expect(releaseOut({ seasonNumber: 1 })).toBe('');
  });
});
