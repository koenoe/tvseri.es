import { describe, expect, it } from 'vitest';

import { disneyRow } from './disneyRow';

const episode = (over: Partial<Parameters<typeof disneyRow>[0]> = {}) => ({
  episode: 3,
  season: 1,
  series: 'Only Murders in the Building',
  title: 'How Well Do You Know Your Neighbors?',
  ...over,
});

describe('disneyRow', () => {
  it('names the series, season and episode by number', () => {
    expect(disneyRow(episode(), 2, 1000)).toEqual({
      episode: 3,
      index: 2,
      season: 1,
      title: 'Only Murders in the Building',
      watchedAt: 1000,
      watchProvider: 'Disney+',
    });
  });

  it('falls back to the episode’s title when it has no number', () => {
    expect(
      disneyRow(episode({ episode: null, season: null }), 0, 5),
    ).toMatchObject({
      episode: 'How Well Do You Know Your Neighbors?',
      season: '',
    });
  });

  it('trims what the pages send', () => {
    expect(
      disneyRow(episode({ series: ' The Bear ', title: ' System ' }), 0, 5),
    ).toMatchObject({ title: 'The Bear' });
  });

  it('is null for a film, and for an episode that names no series', () => {
    expect(disneyRow(episode({ series: null }), 0, 5)).toBeNull();
    expect(disneyRow(episode({ series: '  ' }), 0, 5)).toBeNull();
    expect(disneyRow(episode({ episode: null, title: ' ' }), 0, 5)).toBeNull();
  });
});
