import { describe, expect, it } from 'vitest';

import {
  becauseYouWatchedTitle,
  moreGenreTitle,
  openLabel,
  topPicksTitle,
} from './homeCopy';

describe('Home’s titles', () => {
  it('Top Picks names the page’s month', () => {
    expect(topPicksTitle('2026-12-04')).toBe('Top Picks for December');
  });

  it('the personal rows name their show or genre', () => {
    expect(becauseYouWatchedTitle('Severance')).toBe(
      'Because you watched Severance',
    );
    expect(moreGenreTitle('Drama')).toBe('More Drama');
  });
});

describe('openLabel', () => {
  it('names the series a card opens', () => {
    expect(openLabel('The Wire')).toBe('Open The Wire');
  });
});
