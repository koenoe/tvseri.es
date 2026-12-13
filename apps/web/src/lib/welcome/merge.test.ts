import { describe, expect, it } from 'vitest';

import { mergeLists, PAGE_SIZE, pageOf } from './merge';

const tiles = (prefix: number, n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: prefix * 100 + i }));

describe('mergeLists', () => {
  it('takes one from each list in turn, so every service shows from the top', () => {
    expect(
      mergeLists([tiles(1, 3), tiles(2, 2)]).map((tile) => tile.id),
    ).toEqual([100, 200, 101, 201, 102]);
  });

  it('keeps a series once, where it came first', () => {
    const shared = { id: 7 };
    expect(
      mergeLists([[shared, { id: 1 }], [{ id: 2 }, shared], [shared]]).map(
        (tile) => tile.id,
      ),
    ).toEqual([7, 2, 1]);
  });
});

describe('pageOf', () => {
  it('cuts twelve at a time and says when more follow', () => {
    const all = tiles(1, 30);
    expect(PAGE_SIZE).toBe(12);
    expect(pageOf(all, 1)).toEqual({ items: all.slice(0, 12), nextPage: 2 });
    expect(pageOf(all, 3)).toEqual({ items: all.slice(24), nextPage: null });
    expect(pageOf(all, 4)).toEqual({ items: [], nextPage: null });
  });
});
