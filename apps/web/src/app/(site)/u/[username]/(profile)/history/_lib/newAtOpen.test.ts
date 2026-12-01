import { describe, expect, it } from 'vitest';

import { newAtOpen } from './newAtOpen';

const item = (seriesId: number) => ({ seriesId });

describe('newAtOpen: the first page’s shows new to a visitor', () => {
  it('names each show once, and those in none of the viewer’s lists as fresh', () => {
    const items = [item(1), item(2), item(1), item(3), item(4), item(5)];
    const ids = {
      favorites: [2],
      inProgress: [3],
      watched: [4],
      watchlist: [],
    };
    expect(newAtOpen(items, ids)).toEqual({
      fresh: [1, 5],
      shown: [1, 2, 3, 4, 5],
    });
  });

  it('a show on the viewer’s watchlist is not new to them', () => {
    const ids = { favorites: [], inProgress: [], watched: [], watchlist: [7] };
    expect(newAtOpen([item(7)], ids)).toEqual({ fresh: [], shown: [7] });
  });
});
