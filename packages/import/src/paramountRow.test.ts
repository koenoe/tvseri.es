import { describe, expect, it } from 'vitest';

import { paramountRow } from './paramountRow';

/** As a show's episode list gives it: numbers come as strings */
const episode = (over: Partial<Parameters<typeof paramountRow>[0]> = {}) => ({
  episodeNumber: '3',
  seasonNumber: '2',
  showTitle: 'Tulsa King',
  title: 'Staring Down the Barrel',
  ...over,
});

describe('paramountRow', () => {
  it('names the show, its season and the episode by number', () => {
    expect(paramountRow(episode(), 4, 1000)).toEqual({
      episode: 3,
      index: 4,
      season: 2,
      title: 'Tulsa King',
      watchedAt: 1000,
      watchProvider: 'Paramount Plus',
    });
  });

  it('keeps the episode title for the matcher when the number is missing or not a number', () => {
    expect(paramountRow(episode({ episodeNumber: '' }), 0, 5)).toMatchObject({
      episode: 'Staring Down the Barrel',
    });
    expect(
      paramountRow(episode({ episodeNumber: 'Special' }), 0, 5),
    ).toMatchObject({ episode: 'Staring Down the Barrel' });
  });

  it('reads a season it leaves out as any season', () => {
    expect(paramountRow(episode({ seasonNumber: '' }), 0, 5)).toMatchObject({
      season: '',
    });
  });

  it('trims the show and episode titles', () => {
    expect(
      paramountRow(
        episode({
          episodeNumber: '',
          showTitle: ' 1923 ',
          title: ' Nature’s Empty Throne ',
        }),
        0,
        5,
      ),
    ).toMatchObject({ episode: 'Nature’s Empty Throne', title: '1923' });
  });

  it('is null when it names no show, or no episode', () => {
    expect(paramountRow(episode({ showTitle: ' ' }), 0, 5)).toBeNull();
    expect(
      paramountRow(episode({ episodeNumber: '', title: '' }), 0, 5),
    ).toBeNull();
  });
});
