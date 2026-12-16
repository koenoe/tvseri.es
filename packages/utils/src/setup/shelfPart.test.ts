import { describe, expect, it } from 'vitest';

import { shelfPart } from './shelfPart';

describe('shelfPart: the welcome step a shelf counts on', () => {
  it('counts Watching and the watchlist on Watching', () => {
    expect(shelfPart('watching')).toBe('watching');
    expect(shelfPart('watchlist')).toBe('watching');
  });

  it('counts Up to date and Finished on Watched', () => {
    expect(shelfPart('up-to-date')).toBe('watched');
    expect(shelfPart('finished')).toBe('watched');
  });

  it('counts Stopped and the views over shelves on neither', () => {
    expect(shelfPart('stopped')).toBeNull();
    expect(shelfPart('favourites')).toBeNull();
    expect(shelfPart('all')).toBeNull();
  });
});
