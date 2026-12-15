import { describe, expect, it } from 'vitest';

import { droppedNote, pickedLine, unairedNote } from './words';

describe('droppedNote', () => {
  it('says nothing when the switch kept every service', () => {
    expect(droppedNote([], 'the Netherlands')).toBeNull();
  });

  it('names one service left out', () => {
    expect(droppedNote(['Hulu'], 'the Netherlands')).toBe(
      'Hulu isn’t offered in the Netherlands, so it’s left out.',
    );
  });

  it('names several left out', () => {
    expect(droppedNote(['Hulu', 'Peacock'], 'the UK')).toBe(
      'Hulu and Peacock aren’t offered in the UK, so they’re left out.',
    );
  });
});

describe('pickedLine', () => {
  it('counts only the kinds picked, in order', () => {
    expect(pickedLine({ caughtUp: 2, watching: 1, watchlist: 0 })).toBe(
      '1 Watching · 2 caught up',
    );
    expect(pickedLine({ caughtUp: 0, watching: 0, watchlist: 3 })).toBe(
      '3 on Watchlist',
    );
    expect(pickedLine({ caughtUp: 0, watching: 0, watchlist: 0 })).toBe('');
  });
});

describe('unairedNote', () => {
  it('gives the day when it is known', () => {
    expect(unairedNote(4, 'Dec 18')).toBe(
      'E4 is out Dec 18; the episodes after it aren’t either.',
    );
  });

  it('says it isn’t out yet without a day', () => {
    expect(unairedNote(4, null)).toBe(
      'E4 isn’t out yet; the episodes after it aren’t either.',
    );
  });
});
