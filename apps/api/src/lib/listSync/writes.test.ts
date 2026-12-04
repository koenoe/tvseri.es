import { describe, expect, it } from 'vitest';

import { listWrites } from './writes';

const tvSeries = {
  id: 7,
  numberOfAiredEpisodes: 10,
  posterPath: '/p.jpg',
  slug: 'show-7',
  status: 'Ended',
  title: 'Show 7',
} as const;

const plan = (state: 'watched' | 'in_progress' | 'none', over = true) => ({
  lastWatchedAt: 1_000,
  over,
  regularCount: state === 'none' ? 0 : 5,
  state,
  tvSeries,
});

const item = {
  id: 7,
  posterPath: '/p.jpg',
  slug: 'show-7',
  status: 'Ended',
  title: 'Show 7',
};

describe('listWrites: what a placement plan writes (one rule, two executors)', () => {
  it('caught up on a series that is over: into Finished, out of the rest, off the watchlist', () => {
    expect(listWrites(plan('watched'))).toEqual({
      alsoRemove: ['RESUMING_SOON'],
      put: { ...item, createdAt: 1_000, listId: 'WATCHED' },
      remove: ['IN_PROGRESS', 'UP_TO_DATE'],
      watchlist: 'park',
    });
  });

  it('caught up on a running series: into Up to date, Resuming soon kept', () => {
    expect(listWrites(plan('watched', false))).toEqual({
      alsoRemove: [],
      put: { ...item, createdAt: 1_000, listId: 'UP_TO_DATE' },
      remove: ['IN_PROGRESS', 'WATCHED'],
      watchlist: 'park',
    });
  });

  it('in progress: into In progress, out of both caught-up lists and Resuming soon', () => {
    expect(listWrites(plan('in_progress'), 2_000)).toEqual({
      alsoRemove: ['RESUMING_SOON'],
      put: { ...item, createdAt: 2_000, listId: 'IN_PROGRESS' },
      remove: ['UP_TO_DATE', 'WATCHED'],
      watchlist: 'park',
    });
  });

  it('nothing watched: out of every list, back onto the watchlist', () => {
    expect(listWrites(plan('none'))).toEqual({
      alsoRemove: ['RESUMING_SOON'],
      remove: ['IN_PROGRESS', 'UP_TO_DATE', 'WATCHED'],
      watchlist: 'restore',
    });
  });

  it('places a finished show at the nightly job’s time when it gives one', () => {
    expect(listWrites(plan('watched'), 2_000).put?.createdAt).toBe(2_000);
  });
});
