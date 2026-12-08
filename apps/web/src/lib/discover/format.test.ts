import { describe, expect, it } from 'vitest';
import {
  formatPercent,
  formatSeasons,
  formatShows,
  keywordLabel,
  keywordTitle,
} from './format';

describe('landing numbers', () => {
  it('writes whole percentages and show counts (the genre facts)', () => {
    expect(formatPercent(71)).toBe('71%');
    expect(formatShows(146)).toBe('146 series');
    expect(formatShows(1)).toBe('1 series');
    expect(formatShows(20001)).toBe('20,000+ series');
  });

  it('says seasons, or episodes for a one-season show', () => {
    expect(formatSeasons(7, 33)).toBe('7 seasons');
    expect(formatSeasons(1, 9)).toBe('9 episodes');
    expect(formatSeasons(1, 1)).toBe('1 episode');
    expect(formatSeasons(1, 0)).toBeNull();
  });

  it('title-cases a TMDB keyword as the design does', () => {
    expect(keywordTitle('dystopia')).toBe('Dystopia');
    expect(keywordTitle('post-apocalyptic future')).toBe(
      'Post-apocalyptic future',
    );
  });

  it('changes only the first letter, so capitals inside stay', () => {
    expect(keywordTitle(' new York ')).toBe('New York');
    expect(keywordTitle('BBC')).toBe('BBC');
  });
});

describe('keywordLabel (the design’s wording for a few TMDB keywords)', () => {
  it('writes the labels the design words differently', () => {
    expect(keywordLabel('organized crime')).toBe('Organised crime');
    expect(keywordLabel('Organized crime')).toBe('Organised crime');
  });

  it('sentence-cases every other keyword', () => {
    expect(keywordLabel('post-apocalyptic future')).toBe(
      'Post-apocalyptic future',
    );
    expect(keywordLabel('alternate history')).toBe('Alternate history');
  });
});
