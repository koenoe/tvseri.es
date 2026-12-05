import type { ListItem } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import type { Plan } from '../writes';
import {
  caughtUpShowsOf,
  changesLists,
  isResumingSoon,
  needsCount,
  placeAfterMove,
  reconcileCandidates,
} from './rules';

const DAY = 24 * 60 * 60 * 1000;
const at = (date: string) => Date.parse(date);

const running = {
  lastEpisodeToAir: { airDate: '2025-01-01' },
  nextEpisodeToAir: null,
  status: 'Returning Series',
} as const;
const ended = { ...running, status: 'Ended' } as const;

const watch = (watchedAt: number, seasonNumber = 1, dateUnknown = false) => ({
  dateUnknown,
  episodeNumber: 1,
  seasonNumber,
  watchedAt,
});

describe('needsCount: which caught-up shows the nightly job plans again', () => {
  it('skips a show with nothing aired since its last dated regular watch', () => {
    expect(
      needsCount({
        isFullCheck: false,
        listId: 'UP_TO_DATE',
        tvSeries: running,
        watched: [watch(at('2025-01-03'))],
      }),
    ).toBe(false);
  });

  it('counts it on the weekly full check', () => {
    expect(
      needsCount({
        isFullCheck: true,
        listId: 'UP_TO_DATE',
        tvSeries: running,
        watched: [watch(at('2025-01-03'))],
      }),
    ).toBe(true);
  });

  it('counts it when the watch is inside the 2-day air-date margin', () => {
    expect(
      needsCount({
        isFullCheck: false,
        listId: 'UP_TO_DATE',
        tvSeries: running,
        watched: [watch(at('2025-01-02T23:59:59Z'))],
      }),
    ).toBe(true);
  });

  it('a special or an "I don’t remember" mark is not that watch', () => {
    const base = {
      isFullCheck: false,
      listId: 'UP_TO_DATE',
      tvSeries: running,
    } as const;
    const before = watch(at('2024-12-01'));
    expect(
      needsCount({ ...base, watched: [before, watch(at('2025-02-01'), 0)] }),
    ).toBe(true);
    expect(
      needsCount({
        ...base,
        watched: [before, watch(at('2025-02-01'), 1, true)],
      }),
    ).toBe(true);
  });

  it('counts an Up to date show whose series is over (it moves to Finished)', () => {
    expect(
      needsCount({
        isFullCheck: false,
        listId: 'UP_TO_DATE',
        tvSeries: ended,
        watched: [watch(at('2025-01-03'))],
      }),
    ).toBe(true);
  });

  it('counts a running series in Finished (a renewal moves it)', () => {
    expect(
      needsCount({
        isFullCheck: false,
        listId: 'WATCHED',
        tvSeries: running,
        watched: [watch(at('2025-01-03'))],
      }),
    ).toBe(true);
  });

  it('counts a show without a last aired episode', () => {
    expect(
      needsCount({
        isFullCheck: false,
        listId: 'UP_TO_DATE',
        tvSeries: { ...running, lastEpisodeToAir: null },
        watched: [watch(at('2025-01-03'))],
      }),
    ).toBe(true);
  });
});

describe('placeAfterMove', () => {
  it('a move to In progress surfaces the show now; between caught-up lists its place is kept', () => {
    expect(placeAfterMove('IN_PROGRESS', 100, 999)).toBe(999);
    expect(placeAfterMove('WATCHED', 100, 999)).toBe(100);
    expect(placeAfterMove('UP_TO_DATE', undefined, 999)).toBeUndefined();
  });
});

describe('isResumingSoon: new episodes within 14 days', () => {
  const now = at('2025-03-01');
  const next = (airDate: string) => ({ nextEpisodeToAir: { airDate } });

  it('on the 14th day: yes; the day after: no', () => {
    expect(isResumingSoon(next('2025-03-15'), now)).toBe(true);
    expect(isResumingSoon(next('2025-03-16'), now)).toBe(false);
  });

  it('no next episode: no', () => {
    expect(isResumingSoon({ nextEpisodeToAir: null }, now)).toBe(false);
  });
});

describe('caughtUpShowsOf: the caught-up shows the nightly job checks', () => {
  const item = (id: number, status: ListItem['status'] = 'Ended') => ({
    id,
    status,
  });

  it('every Up to date show, and the Finished shows not over', () => {
    expect(
      caughtUpShowsOf({
        facts: new Map([
          [
            3,
            { nextEpisodeToAir: { airDate: '2025-04-01' }, status: 'Canceled' },
          ],
          [4, { nextEpisodeToAir: null, status: 'Ended' }],
        ]),
        finished: [item(2, 'Returning Series'), item(3), item(4), item(5)],
        upToDate: [item(1, 'Returning Series')],
      }),
    ).toEqual([
      { item: item(1, 'Returning Series'), listId: 'UP_TO_DATE' },
      { item: item(2, 'Returning Series'), listId: 'WATCHED' },
      { item: item(3), listId: 'WATCHED' },
    ]);
  });

  it('a show in both lists is left to the reconcile', () => {
    expect(
      caughtUpShowsOf({
        facts: new Map(),
        finished: [item(1, 'Returning Series')],
        upToDate: [item(1, 'Returning Series')],
      }),
    ).toEqual([]);
  });
});

describe('reconcileCandidates: the shows the reconcile plans again', () => {
  const NOW = at('2025-03-01');
  const watched = (regular: number, lastWatchedAt: number) => ({
    items: [],
    lastWatchedAt,
    regular,
  });

  it('listed with nothing regular watched, or in more than one list', () => {
    expect(
      reconcileCandidates({
        placed: {
          IN_PROGRESS: new Map([
            [1, 10],
            [2, 20],
          ]),
          UP_TO_DATE: new Map([[2, 20]]),
          WATCHED: new Map([[3, 30]]),
        },
        prefsChanged: [],
        recentSince: NOW - 2 * DAY,
        watchedBySeries: new Map([
          [2, watched(5, NOW - 10 * DAY)],
          [3, watched(5, NOW - 10 * DAY)],
        ]),
        watchlist: new Set(),
      }),
    ).toEqual({ listedPrefsChanged: [], listedWrong: [1, 2], unlisted: [] });
  });

  it('prefs changed lately: only a listed show', () => {
    expect(
      reconcileCandidates({
        placed: {
          IN_PROGRESS: new Map([[1, 10]]),
          UP_TO_DATE: new Map(),
          WATCHED: new Map(),
        },
        prefsChanged: [9, 1],
        recentSince: NOW - 2 * DAY,
        watchedBySeries: new Map([[1, watched(2, NOW - 10 * DAY)]]),
        watchlist: new Set(),
      }).listedPrefsChanged,
    ).toEqual([1]);
  });

  it('watched and in no list: only when watched since `recentSince` and not on the watchlist', () => {
    expect(
      reconcileCandidates({
        placed: {
          IN_PROGRESS: new Map(),
          UP_TO_DATE: new Map(),
          WATCHED: new Map(),
        },
        prefsChanged: [],
        recentSince: NOW - 2 * DAY,
        watchedBySeries: new Map([
          [1, watched(1, NOW - DAY)],
          [2, watched(1, NOW - 3 * DAY)],
          [3, watched(1, NOW - DAY)],
          [4, watched(0, NOW - DAY)],
        ]),
        watchlist: new Set([3]),
      }).unlisted,
    ).toEqual([1]);
  });
});

describe('changesLists: whether a reconcile plan changes the lists as read', () => {
  const tvSeries = {
    id: 1,
    numberOfAiredEpisodes: 4,
    posterPath: '',
    slug: 's',
    status: 'Ended',
    title: 'S',
  } as const;
  const plan = (state: Plan['state'], regularCount = 4, over = true): Plan => ({
    lastWatchedAt: 1,
    over,
    regularCount,
    state,
    tvSeries,
  });

  it('a show already where it belongs is not written again', () => {
    expect(changesLists(plan('watched'), ['WATCHED'])).toBe(false);
  });

  it('a show in the wrong list, in two lists, or in none it belongs in: a change', () => {
    expect(changesLists(plan('watched', 4, false), ['WATCHED'])).toBe(true);
    expect(changesLists(plan('watched'), ['WATCHED', 'UP_TO_DATE'])).toBe(true);
    expect(changesLists(plan('in_progress'), [])).toBe(true);
    expect(changesLists(plan('none', 0), ['IN_PROGRESS'])).toBe(true);
  });

  it('in no list with nothing to place, or a plan that can’t place it: no change', () => {
    expect(changesLists(plan('none', 0), [])).toBe(false);
    expect(changesLists(plan('none', 2), ['IN_PROGRESS'])).toBe(false);
  });
});
