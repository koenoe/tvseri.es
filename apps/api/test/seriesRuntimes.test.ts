import { afterEach, describe, expect, it, vi } from 'vitest';

import { getShow } from '@/lib/catalogue';
import { getSeriesRuntimes, getSeriesRuntimesOf } from '@/lib/seriesRuntimes';
import { db } from './db';
import { onTmdb, requestedUrls, resetRequests } from './fakeHttp';
import { fakeShow } from './fixtures/tmdb';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const T0 = Date.UTC(2026, 10, 1);

const appends = () =>
  requestedUrls().map((url) => url.searchParams.get('append_to_response'));

/** A stale entry's refresh runs behind the answer: let it land */
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

const seasonsOf = (counts: ReadonlyArray<number>) =>
  counts.map((episodeCount, index) => ({
    episodeCount,
    seasonNumber: index + 1,
  }));

afterEach(() => {
  vi.useRealTimers();
});

describe('series runtimes: read once, then only what can still change', () => {
  it('reads every season of a new show, then serves it from the Cache table', async () => {
    vi.useFakeTimers({ now: T0, toFake: ['Date'] });
    fakeShow({
      id: 1,
      seasons: [
        { airDate: '2019-01-01', episodes: 2, runtime: 40 },
        { airDate: '2020-01-01', episodes: 3, runtime: 50 },
      ],
    });

    const first = await getSeriesRuntimes([
      { id: 1, seasons: seasonsOf([2, 3]) },
    ]);
    expect(first.get(1)).toEqual({ 1: [40, 40], 2: [50, 50, 50] });
    expect(appends()).toEqual(['season/1,season/2']);

    resetRequests();
    vi.setSystemTime(T0 + 5 * HOUR);
    const second = await getSeriesRuntimes([
      { id: 1, seasons: seasonsOf([2, 3]) },
    ]);
    expect(second.get(1)).toEqual(first.get(1));
    expect(requestedUrls()).toHaveLength(0);
  });

  it('asks TMDB nothing for a settled show past 6 hours, nor once the facts’ week has gone', async () => {
    vi.useFakeTimers({ now: T0, toFake: ['Date'] });
    fakeShow({
      id: 2,
      seasons: [
        { airDate: '2019-01-01', episodes: 2, runtime: 40 },
        { airDate: '2020-01-01', episodes: 2, runtime: 45 },
      ],
    });
    await getSeriesRuntimes([{ id: 2, seasons: seasonsOf([2, 2]) }]);

    // Past the facts' 7 days and DynamoDB's sweep: still kept
    vi.setSystemTime(T0 + 8 * DAY);
    db.sweepExpired('Cache');
    resetRequests();
    const found = await getSeriesRuntimes([
      { id: 2, seasons: seasonsOf([2, 2]) },
    ]);
    await settle();

    expect(found.get(2)).toEqual({ 1: [40, 40], 2: [45, 45] });
    expect(requestedUrls()).toHaveLength(0);
  });

  it('past 6 hours re-reads only the latest season, while it has episodes without a runtime', async () => {
    vi.useFakeTimers({ now: T0, toFake: ['Date'] });
    fakeShow({
      id: 3,
      seasons: [
        { airDate: '2019-01-01', episodes: 2, runtime: 40 },
        { airDate: '2020-01-01', episodes: 3, runtimes: [50, 0, 0] },
      ],
    });
    await getSeriesRuntimes([{ id: 3, seasons: seasonsOf([2, 3]) }]);
    // TMDB fills in the new episodes' runtimes
    fakeShow({
      id: 3,
      seasons: [
        { airDate: '2019-01-01', episodes: 2, runtime: 40 },
        { airDate: '2020-01-01', episodes: 3, runtimes: [50, 52, 0] },
      ],
    });

    vi.setSystemTime(T0 + 7 * HOUR);
    resetRequests();
    const served = await getSeriesRuntimes([
      { id: 3, seasons: seasonsOf([2, 3]) },
    ]);
    await settle();

    expect(served.get(3)?.[1]).toEqual([40, 40]);
    expect(appends()).toEqual(['season/2']);
    resetRequests();
    const refreshed = await getSeriesRuntimes([
      { id: 3, seasons: seasonsOf([2, 3]) },
    ]);
    expect(refreshed.get(3)).toEqual({ 1: [40, 40], 2: [50, 52, 0] });
    expect(requestedUrls()).toHaveLength(0);
  });

  it('reads a season it has not stored before answering, and only that one', async () => {
    vi.useFakeTimers({ now: T0, toFake: ['Date'] });
    const twoSeasons = [
      { airDate: '2019-01-01', episodes: 2, runtime: 40 },
      { airDate: '2020-01-01', episodes: 2, runtime: 45 },
    ];
    fakeShow({ id: 4, seasons: twoSeasons });
    await getSeriesRuntimes([{ id: 4, seasons: seasonsOf([2, 2]) }]);
    fakeShow({
      id: 4,
      seasons: [
        ...twoSeasons,
        { airDate: '2021-01-01', episodes: 2, runtime: 55 },
      ],
    });

    vi.setSystemTime(T0 + HOUR);
    resetRequests();
    const found = await getSeriesRuntimes([
      { id: 4, seasons: seasonsOf([2, 2, 2]) },
    ]);

    expect(found.get(4)).toEqual({ 1: [40, 40], 2: [45, 45], 3: [55, 55] });
    expect(appends()).toEqual(['season/3']);
  });

  it('reads a show whole again 30 days after its last whole read, however often it was asked for since', async () => {
    vi.useFakeTimers({ now: T0, toFake: ['Date'] });
    // Season 1 was still filling in when season 2 began: never the latest again
    fakeShow({
      id: 9,
      seasons: [
        { airDate: '2019-01-01', episodes: 2, runtimes: [40, 0] },
        { airDate: '2020-01-01', episodes: 2, runtime: 45 },
      ],
    });
    await getSeriesRuntimes([{ id: 9, seasons: seasonsOf([2, 2]) }]);
    fakeShow({
      id: 9,
      seasons: [
        { airDate: '2019-01-01', episodes: 2, runtime: 40 },
        { airDate: '2020-01-01', episodes: 2, runtime: 45 },
      ],
    });
    for (const day of [10, 20, 29]) {
      vi.setSystemTime(T0 + day * DAY);
      await getSeriesRuntimes([{ id: 9, seasons: seasonsOf([2, 2]) }]);
      await settle();
    }

    vi.setSystemTime(T0 + 31 * DAY);
    db.sweepExpired('Cache');
    resetRequests();
    const found = await getSeriesRuntimes([
      { id: 9, seasons: seasonsOf([2, 2]) },
    ]);

    expect(found.get(9)?.[1]).toEqual([40, 40]);
    expect(appends()).toEqual(['season/1,season/2']);
  });

  it('any refresh verifies an older season stored before its numbers were, once', async () => {
    vi.useFakeTimers({ now: T0, toFake: ['Date'] });
    const id = 10;
    fakeShow({
      id,
      seasons: [
        { airDate: '2019-01-01', episodes: 3, numbers: [1, 3, 4] },
        { airDate: '2020-01-01', episodes: 1 },
      ],
    });
    // The hole is a zero, just like an episode without a runtime
    db.seed('Cache', [
      {
        pk: `CACHE#series-runtimes:v2:${id}`,
        value: JSON.stringify({
          fetchedAt: T0 - DAY,
          readAt: T0 - DAY,
          runtimes: { 1: [30, 0, 30, 30], 2: [30] },
        }),
      },
    ]);
    const read = async () => {
      resetRequests();
      await getSeriesRuntimes([{ id, seasons: seasonsOf([3, 1]) }]);
      await settle();
      return appends();
    };

    expect(await read()).toEqual(['season/1']);
    expect((await getShow(id))?.seasons?.[0]?.episodeNumbers).toEqual([
      1, 3, 4,
    ]);
    vi.setSystemTime(T0 + 7 * HOUR);
    expect(await read()).toEqual([]);
  });

  it('a season keeps its numbers after its entry lapses, until it is read again', async () => {
    vi.useFakeTimers({ now: T0, toFake: ['Date'] });
    const id = 11;
    fakeShow({
      id,
      seasons: [{ airDate: '2019-01-01', episodes: 3, numbers: [1, 3, 4] }],
    });
    await getSeriesRuntimes([{ id, seasons: seasonsOf([3]) }]);

    vi.setSystemTime(T0 + 30 * DAY + HOUR);
    expect((await getShow(id))?.seasons?.[0]?.episodeNumbers).toEqual([
      1, 3, 4,
    ]);
  });

  it('stores nothing when a call fails: what was stored is served, a new show is left out', async () => {
    vi.useFakeTimers({ now: T0, toFake: ['Date'] });
    fakeShow({
      id: 5,
      seasons: [{ airDate: '2019-01-01', episodes: 2, runtimes: [40, 0] }],
    });
    await getSeriesRuntimes([{ id: 5, seasons: seasonsOf([2]) }]);
    onTmdb('/tv/5', {}, { status: 500 });
    onTmdb('/tv/6', {}, { status: 500 });

    vi.setSystemTime(T0 + 7 * HOUR);
    const found = await getSeriesRuntimes([
      { id: 5, seasons: seasonsOf([2]) },
      { id: 6, seasons: seasonsOf([2]) },
    ]);
    await settle();

    expect(found.get(5)).toEqual({ 1: [40, 0] });
    expect(found.has(6)).toBe(false);
    const stored = db
      .dump('Cache')
      .filter((item) => String(item.pk).includes('series-runtimes'));
    expect(stored).toHaveLength(1);
  });
});

describe("the show page's runtimes", () => {
  it('throws a TMDB failure when nothing is stored (the route answers 5xx)', async () => {
    onTmdb('/tv/7', {}, { status: 500 });
    await expect(getSeriesRuntimesOf(7)).rejects.toThrow();
  });

  it('serves stored runtimes when the refresh fails', async () => {
    vi.useFakeTimers({ now: T0, toFake: ['Date'] });
    fakeShow({
      id: 8,
      seasons: [{ airDate: '2019-01-01', episodes: 2, runtimes: [40, 0] }],
    });
    await getSeriesRuntimesOf(8);
    onTmdb('/tv/8', {}, { status: 500 });
    vi.setSystemTime(T0 + 7 * HOUR);

    expect(await getSeriesRuntimesOf(8)).toEqual({ 1: [40, 0] });
  });
});
