import { describe, expect, it } from 'vitest';

import { relationOf } from '@/lib/profile/relation';

const ids = {
  favorites: [1],
  inProgress: [4],
  watched: [1, 2],
  watchlist: [3],
};

describe('relationOf', () => {
  it('reads the strongest relation first', () => {
    expect(relationOf(ids, 1)).toBe('both-love');
    expect(relationOf(ids, 2)).toBe('seen');
    expect(relationOf(ids, 4)).toBe('watching');
    expect(relationOf(ids, 3)).toBe('watchlist');
    expect(relationOf(ids, 9)).toBe('new');
  });

  it('is only "both like" when the owner likes it too', () => {
    expect(relationOf(ids, 1, { ownerFavourite: false })).toBe('seen');
    expect(relationOf(ids, 1, { ownerFavourite: true })).toBe('both-love');
  });

  it('is "both stopped" when you both stopped it, after "both like"', () => {
    const quit = { ...ids, inProgress: [4, 5], stopped: [4, 1] };
    expect(relationOf(quit, 4, { ownerStopped: true })).toBe('both-stopped');
    // your stop alone, or theirs alone, is no shared one; a show you
    // stopped is one you've seen, never one you're watching
    expect(relationOf(quit, 4)).toBe('seen');
    expect(relationOf(quit, 5, { ownerStopped: true })).toBe('watching');
    expect(
      relationOf(quit, 1, { ownerFavourite: true, ownerStopped: true }),
    ).toBe('both-love');
  });

  it('reads a favourite you never finished as seen without theirs', () => {
    const lone = { ...ids, favorites: [7] };
    expect(relationOf(lone, 7, { ownerFavourite: false })).toBe('seen');
  });
});
