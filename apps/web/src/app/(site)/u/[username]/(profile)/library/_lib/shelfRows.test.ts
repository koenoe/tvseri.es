import type { LibraryCounts } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { shelvesFor } from './shelfRows';

const COUNTS: LibraryCounts = {
  all: 9,
  favourites: 1,
  finished: 2,
  snoozed: 0,
  stopped: 0,
  'up-to-date': 0,
  watching: 3,
  watchlist: 2,
};

describe('shelvesFor', () => {
  it('leaves Stopped and Snoozed out at 0, and Up to date when not counted', () => {
    const { 'up-to-date': _, ...uncounted } = COUNTS;
    expect(shelvesFor(uncounted, 'watching')).toEqual([
      'watching',
      'watchlist',
      'finished',
      'favourites',
      'all',
    ]);
    expect(
      shelvesFor({ ...COUNTS, snoozed: 1, stopped: 2 }, 'watching'),
    ).toEqual([
      'watching',
      'up-to-date',
      'watchlist',
      'snoozed',
      'stopped',
      'finished',
      'favourites',
      'all',
    ]);
  });

  it('keeps the shelf on screen at 0', () => {
    for (const shelf of ['snoozed', 'stopped', 'up-to-date'] as const) {
      expect(shelvesFor(COUNTS, shelf)).toContain(shelf);
    }
  });
});
