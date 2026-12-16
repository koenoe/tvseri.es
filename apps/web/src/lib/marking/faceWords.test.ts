import { describe, expect, it } from 'vitest';

import { ON_WATCHLIST, seenItName, watchlistName } from './faceWords';

describe('the marking controls’ accessible names', () => {
  it('start with the words the control shows, then what a press does to which series', () => {
    expect(seenItName('The Bear')).toBe('Seen it: mark The Bear as seen');
    expect(watchlistName('Watchlist', false, 'The Bear')).toBe(
      'Watchlist: add The Bear to your watchlist',
    );
    expect(watchlistName('Add to watchlist', false, 'The Bear')).toBe(
      'Add to watchlist: add The Bear to your watchlist',
    );
    expect(watchlistName(ON_WATCHLIST, true, 'The Bear')).toBe(
      'On watchlist: remove The Bear from your watchlist',
    );
  });
});
