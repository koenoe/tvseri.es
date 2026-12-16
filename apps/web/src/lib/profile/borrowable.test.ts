import { describe, expect, it } from 'vitest';

import { borrowable, withoutShows } from './borrowable';

describe('withoutShows: never the same show twice', () => {
  it('leaves out the shows Up next borrowed, in order', () => {
    const cards = [5, 1, 7, 2].map((id) => ({ id }));
    expect(withoutShows(cards, new Set([1, 2]))).toEqual([
      { id: 5 },
      { id: 7 },
    ]);
  });
});

describe('borrowable: never a series you already have', () => {
  it('leaves out what you watch, finished, saved or favourited, and what Up next borrowed', () => {
    const cards = [5, 1, 7, 2, 9, 4, 3].map((id) => ({ id }));
    const library = {
      favorites: [3],
      inProgress: [7],
      watched: [9],
      watchlist: [4],
    };
    expect(borrowable(cards, new Set([1, 2]), library)).toEqual([{ id: 5 }]);
  });

  it('without the library (its read failed) still leaves out Up next', () => {
    const cards = [5, 1].map((id) => ({ id }));
    expect(borrowable(cards, new Set([1]), null)).toEqual([{ id: 5 }]);
  });
});
