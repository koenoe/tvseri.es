import { describe, expect, it } from 'vitest';

import { unseenShows } from './unseenShows';

describe('unseenShows', () => {
  const shows = [1, 2, 3, 4].map((id) => ({
    id,
    posterImage: '',
    title: `Show ${id}`,
  }));

  it('never offers a show from one of your lists', () => {
    const library = {
      favorites: [1],
      inProgress: [2],
      watched: [],
      watchlist: [4],
    };
    expect(unseenShows(shows, library).map((item) => item.id)).toEqual([3]);
  });

  it('offers nothing when your lists could not be read', () => {
    expect(unseenShows(shows, null)).toEqual([]);
  });

  it('hands the client only what a tile draws, not the whole show', () => {
    const empty = { favorites: [], inProgress: [], watched: [], watchlist: [] };
    const whole = [{ ...shows[0], overview: 'Long text', seasons: [] }];
    expect(unseenShows(whole as typeof shows, empty)).toEqual([
      { id: 1, posterImage: '', title: 'Show 1' },
    ]);
  });

  it('reads past the first 20 candidates when earlier ones are already known', () => {
    const pool = Array.from({ length: 24 }, (_, index) => ({
      id: index + 1,
      posterImage: '',
      title: `Show ${index + 1}`,
    }));
    const library = {
      favorites: [],
      inProgress: [],
      watched: Array.from({ length: 16 }, (_, index) => index + 1),
      watchlist: [],
    };
    expect(unseenShows(pool, library).map((item) => item.id)).toEqual([
      17, 18, 19, 20, 21, 22, 23, 24,
    ]);
  });
});
