import { describe, expect, it } from 'vitest';

import { shelfPart } from './shelfPart';

describe('shelfPart: the welcome step a shelf counts on', () => {
  it('counts Watching and the watchlist on Watching', () => {
    expect(shelfPart('watching')).toBe('watching');
    expect(shelfPart('watchlist')).toBe('watching');
  });

  it('counts Up to date, Finished and Stopped on Watched: history', () => {
    expect(shelfPart('up-to-date')).toBe('watched');
    expect(shelfPart('finished')).toBe('watched');
    expect(shelfPart('stopped')).toBe('watched');
  });

  it('counts the views over shelves on neither', () => {
    expect(shelfPart('favourites')).toBeNull();
    expect(shelfPart('all')).toBeNull();
  });
});
