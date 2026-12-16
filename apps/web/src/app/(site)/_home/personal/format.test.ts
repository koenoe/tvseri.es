import { describe, expect, it } from 'vitest';

import {
  becauseSubtitle,
  finishLine,
  moreGenreLength,
  reasonLine,
  watchlistShareLine,
} from '@/lib/home/personalFormat';

describe('finishLine', () => {
  it('reads as the lane draws it', () => {
    expect(finishLine(120)).toBe('2h to finish the season');
    expect(finishLine(190)).toBe('3h 10m to finish the season');
  });
});

describe('reasonLine', () => {
  it('writes network and keyword reasons', () => {
    expect(
      reasonLine({ kind: 'network', label: 'Apple TV' }, 'Severance'),
    ).toBe('Apple TV, like Severance');
    expect(
      reasonLine({ kind: 'keyword', label: 'dystopia' }, 'Severance'),
    ).toBe('Dystopia, like Severance');
  });

  it('falls back to the source for a plain recommendation', () => {
    expect(reasonLine({ kind: 'recommendation', label: '' }, 'Severance')).toBe(
      'Like Severance',
    );
    expect(reasonLine({ kind: 'keyword', label: ' ' }, 'Severance')).toBe(
      'Like Severance',
    );
  });
});

describe('becauseSubtitle', () => {
  it('says where the show came from', () => {
    expect(becauseSubtitle('favorite')).toBe(
      'Your favourite, minus what you’ve seen',
    );
    expect(becauseSubtitle('watched')).toBe(
      'You finished it, minus what you’ve seen',
    );
  });
});

describe('watchlistShareLine', () => {
  const genre = 'Sci-Fi & Fantasy';

  it('reads the line for half', () => {
    expect(watchlistShareLine({ matching: 4, sampled: 8 }, genre)).toBe(
      'Half of your watchlist is Sci-Fi & Fantasy',
    );
  });

  it('rounds the share to plain words', () => {
    expect(watchlistShareLine({ matching: 8, sampled: 8 }, genre)).toBe(
      'All of your watchlist is Sci-Fi & Fantasy',
    );
    expect(watchlistShareLine({ matching: 6, sampled: 8 }, genre)).toBe(
      'Most of your watchlist is Sci-Fi & Fantasy',
    );
    expect(watchlistShareLine({ matching: 5, sampled: 8 }, genre)).toBe(
      'Over half of your watchlist is Sci-Fi & Fantasy',
    );
    expect(watchlistShareLine({ matching: 3, sampled: 8 }, genre)).toBe(
      'A third of your watchlist is Sci-Fi & Fantasy',
    );
    expect(watchlistShareLine({ matching: 2, sampled: 8 }, genre)).toBe(
      'A quarter of your watchlist is Sci-Fi & Fantasy',
    );
    expect(watchlistShareLine({ matching: 1, sampled: 8 }, genre)).toBe(
      'Some of your watchlist is Sci-Fi & Fantasy',
    );
  });

  it('has a plain line without a sample', () => {
    expect(watchlistShareLine({ matching: 0, sampled: 0 }, genre)).toBe(
      'Picked from your watchlist',
    );
  });
});

describe('moreGenreLength', () => {
  it('takes the episodes, year and length from the show’s summary', () => {
    expect(
      moreGenreLength(
        { releaseYear: '2002' },
        { episodes: 60, totalMinutes: 3480, year: 2002 },
      ),
    ).toEqual({ episodes: 60, minutes: 3480, year: 2002 });
  });

  // a summary the API couldn't give leaves the year the row always had
  it('falls back to the release year alone', () => {
    expect(moreGenreLength({ releaseYear: '2019' })).toEqual({
      episodes: 0,
      minutes: null,
      year: 2019,
    });
    expect(
      moreGenreLength(
        { releaseYear: '2019' },
        { episodes: 8, totalMinutes: null, year: null },
      ),
    ).toEqual({ episodes: 8, minutes: null, year: 2019 });
    expect(moreGenreLength({ releaseYear: '' }).year).toBeNull();
  });
});
