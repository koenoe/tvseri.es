import { describe, expect, it } from 'vitest';

import { appleTvRow } from './appleTvRow';

const episode = (over: Partial<Parameters<typeof appleTvRow>[0]> = {}) => ({
  episodeNumber: 8,
  seasonNumber: 4,
  showTitle: 'Ted Lasso',
  title: 'Follow the Anger',
  ...over,
});

describe('appleTvRow', () => {
  it('names the show, its season and the episode by number', () => {
    expect(appleTvRow(episode(), 2, 1000)).toEqual({
      episode: 8,
      index: 2,
      season: 4,
      title: 'Ted Lasso',
      watchedAt: 1000,
      watchProvider: 'Apple TV+',
    });
  });

  it('keeps the episode title for the matcher when Apple gives no number', () => {
    expect(appleTvRow(episode({ episodeNumber: null }), 0, 5)).toMatchObject({
      episode: 'Follow the Anger',
      season: 4,
    });
  });

  it('reads a season Apple leaves out as any season', () => {
    expect(appleTvRow(episode({ seasonNumber: null }), 0, 5)).toMatchObject({
      season: '',
    });
  });

  it('trims the show title', () => {
    expect(
      appleTvRow(episode({ showTitle: ' Slow Horses ' }), 0, 5),
    ).toMatchObject({ title: 'Slow Horses' });
  });

  it('is null when it names no show, or no episode', () => {
    expect(appleTvRow(episode({ showTitle: ' ' }), 0, 5)).toBeNull();
    expect(
      appleTvRow(episode({ episodeNumber: null, title: '' }), 0, 5),
    ).toBeNull();
  });
});
