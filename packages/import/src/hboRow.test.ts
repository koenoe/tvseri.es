import { describe, expect, it } from 'vitest';

import { hboRow } from './hboRow';

const episode = (over: Partial<Parameters<typeof hboRow>[0]> = {}) => ({
  episodeNumber: 3,
  name: 'Lifeboats',
  seasonNumber: 1,
  showName: 'Succession',
  videoType: 'EPISODE',
  ...over,
});

describe('hboRow', () => {
  it('names the show, season and episode by number', () => {
    expect(hboRow(episode(), 4, 1000)).toEqual({
      episode: 3,
      index: 4,
      season: 1,
      title: 'Succession',
      watchedAt: 1000,
      watchProvider: 'HBO Max',
    });
  });

  // An import's date is no watch date: the write marks it "I don't remember"
  it('carries an unknown date as null', () => {
    expect(hboRow(episode(), 0, null)).toMatchObject({ watchedAt: null });
  });

  it('falls back to the episode’s title when it has no number', () => {
    expect(
      hboRow(episode({ episodeNumber: null, seasonNumber: null }), 0, 5),
    ).toMatchObject({ episode: 'Lifeboats', season: '' });
  });

  it('trims what the catalogue sends', () => {
    expect(
      hboRow(episode({ name: ' Pilot ', showName: ' Euphoria ' }), 0, 5),
    ).toMatchObject({ title: 'Euphoria' });
  });

  it('is null for a film, and for an episode that names no show', () => {
    expect(hboRow(episode({ videoType: 'MOVIE' }), 0, 5)).toBeNull();
    expect(hboRow(episode({ showName: null }), 0, 5)).toBeNull();
    expect(hboRow(episode({ showName: '  ' }), 0, 5)).toBeNull();
    expect(
      hboRow(episode({ episodeNumber: null, name: ' ' }), 0, 5),
    ).toBeNull();
  });
});
