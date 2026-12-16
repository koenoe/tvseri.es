import { type WriteAnswer, WriteAnswerSchema } from '@tvseri.es/schemas';
import * as v from 'valibot';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getSeriesFacts } from '@/lib/seriesFacts';
import { db } from './db';
import { requestedUrls, resetRequests } from './fakeHttp';
import { fakeShow } from './fixtures/tmdb';
import { seedLibrary, seedWatched } from './library';
import { request } from './request';
import { seedUser, USER_ID } from './seed';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-12T12:00:00Z'));
});

// The stream and the catalogue keep TMDB shows in module caches: one id per test
let nextShow = 9700;
const newShow = (episodes = 3) => {
  nextShow += 1;
  fakeShow({ id: nextShow, seasons: [{ airDate: '2020-01-01', episodes }] });
  return nextShow;
};

const STATE = '?include=state';

/** The answer, its `state` parsed as a client parses it (the shared schema) */
const answer = async (
  response: Response,
): Promise<WriteAnswer & Readonly<{ items?: unknown[] }>> => {
  expect(response.ok).toBe(true);
  const body = await response.json();
  return { ...body, ...v.parse(WriteAnswerSchema, body) };
};

const listBody = (show: number) => ({
  id: show,
  posterPath: '/p.jpg',
  slug: 's',
  status: 'Ended',
  title: 'S',
});

const batchRow = (show: number, episodeNumber: number) => ({
  episode: {
    airDate: '2020-01-01',
    episodeNumber,
    runtime: 30,
    seasonNumber: 1,
    stillPath: null,
    title: `E${episodeNumber}`,
  },
  tvSeries: { id: show, posterPath: '/p.jpg', slug: 's', title: 'S' },
  userId: USER_ID,
  watchedAt: Date.UTC(2026, 10, 11),
});

const mark = (show: number, episodes: ReadonlyArray<number>, query = STATE) =>
  request(`/user/${USER_ID}/watched/batch${query}`, {
    as: USER_ID,
    body: episodes.map((episode) => batchRow(show, episode)),
    method: 'POST',
  });

describe('a write answers the series’ new state when asked (?include=state)', () => {
  it('a mark: watching, the next episode, Up next, its shelf and the counts', async () => {
    seedUser();
    const show = newShow();
    await getSeriesFacts([show]);

    const { items, state } = await answer(await mark(show, [1]));

    expect(items).toHaveLength(1);
    const series = state.series[String(show)];
    expect(series?.seriesState).toEqual({
      next: { episodeNumber: 2, seasonNumber: 1 },
      onWatchlist: false,
      seasonTotal: 3,
      seasonWatched: 1,
      state: 'watching',
    });
    expect(series?.upNext).toMatchObject({
      code: 'S01E02',
      lastWatchedCode: 'S01E01',
      seriesId: show,
      toWatch: 2,
    });
    expect(series?.stop).toEqual({ at: null, stopped: false });
    expect(series?.library).toEqual({
      favourite: false,
      finished: false,
      snoozed: false,
      stopped: false,
      upToDate: false,
      watching: true,
      watchlist: false,
    });
    expect(state.counts).toMatchObject({ all: 1, watching: 1 });
  });

  it('the last episode: finished, nothing up next', async () => {
    seedUser();
    const show = newShow(2);
    await getSeriesFacts([show]);
    await mark(show, [1]);

    const { state } = await answer(await mark(show, [2]));

    const series = state.series[String(show)];
    expect(series?.seriesState).toEqual({
      onWatchlist: false,
      state: 'finished',
    });
    expect(series?.upNext).toBeNull();
    expect(series?.library).toMatchObject({ finished: true, watching: false });
    expect(state.counts).toMatchObject({ finished: 1, watching: 0 });
  });

  it('new watching ends a stop, as the API records it', async () => {
    seedUser();
    const show = newShow();
    await getSeriesFacts([show]);
    seedLibrary(USER_ID, { IN_PROGRESS: [show] });
    seedWatched(USER_ID, show, [[1, 1]]);
    db.seed('Lists', [
      {
        paused: 'stop',
        pk: `USER#${USER_ID}`,
        sk: `PREF#SERIES#${show}`,
        stoppedAt: { at: 5, code: 'S01E01' },
      },
    ]);
    const before = await answer(
      await request(`/user/${USER_ID}/list/favorites${STATE}`, {
        as: USER_ID,
        body: listBody(show),
        method: 'POST',
      }),
    );
    expect(before.state.series[String(show)]?.stop).toEqual({
      at: { at: 5, code: 'S01E01' },
      stopped: true,
    });
    // Stopped is set aside: no Up next while it holds
    expect(before.state.series[String(show)]?.upNext).toBeNull();

    const { state } = await answer(await mark(show, [2]));

    expect(state.series[String(show)]?.stop).toEqual({
      at: null,
      stopped: false,
    });
    expect(state.series[String(show)]?.upNext).toMatchObject({
      code: 'S01E03',
    });
  });

  it('an unmark, a scope mark and a scope unmark answer it too', async () => {
    seedUser();
    const show = newShow();
    await getSeriesFacts([show]);
    await mark(show, [1, 2]);

    const unmarked = await answer(
      await request(`/user/${USER_ID}/watched/batch/delete${STATE}`, {
        as: USER_ID,
        body: [
          {
            episodeNumber: 2,
            seasonNumber: 1,
            tvSeries: batchRow(show, 2).tvSeries,
            userId: USER_ID,
          },
        ],
        method: 'POST',
      }),
    );
    expect(unmarked.state.series[String(show)]?.seriesState).toMatchObject({
      next: { episodeNumber: 2, seasonNumber: 1 },
      state: 'watching',
    });

    const season = await answer(
      await request(
        `/user/${USER_ID}/watched/series/${show}/season/1${STATE}&view=progress`,
        { as: USER_ID, body: { watchProvider: null }, method: 'POST' },
      ),
    );
    expect(season.state.series[String(show)]?.seriesState).toEqual({
      onWatchlist: false,
      state: 'finished',
    });

    const cleared = await answer(
      await request(`/user/${USER_ID}/watched/series/${show}${STATE}`, {
        as: USER_ID,
        method: 'DELETE',
      }),
    );
    expect(cleared.state.series[String(show)]).toMatchObject({
      library: { finished: false, watching: false },
      seriesState: { state: 'new' },
      upNext: null,
    });
  });

  it('a watchlist add and remove', async () => {
    seedUser();
    const show = newShow();

    const added = await answer(
      await request(`/user/${USER_ID}/list/watchlist${STATE}`, {
        as: USER_ID,
        body: listBody(show),
        method: 'POST',
      }),
    );
    expect(added.state.series[String(show)]?.seriesState).toEqual({
      onWatchlist: true,
      state: 'watchlist',
    });
    expect(added.state.counts.watchlist).toBe(1);

    const removed = await answer(
      await request(`/user/${USER_ID}/list/watchlist/${show}${STATE}`, {
        as: USER_ID,
        method: 'DELETE',
      }),
    );
    expect(removed.state.series[String(show)]?.seriesState).toEqual({
      onWatchlist: false,
      state: 'new',
    });
    expect(removed.state.counts.watchlist).toBe(0);
  });

  it('says when the facts behind its state aren’t stored: not known, not “nothing left”', async () => {
    seedUser();
    const show = newShow();
    // In progress with nothing stored of the show (a write never asks TMDB)
    seedLibrary(USER_ID, { IN_PROGRESS: [show] });
    seedWatched(USER_ID, show, [[1, 1]]);

    const { state } = await answer(
      await request(`/user/${USER_ID}/list/favorites${STATE}`, {
        as: USER_ID,
        body: listBody(show),
        method: 'POST',
      }),
    );

    expect(state.series[String(show)]).toMatchObject({
      factsKnown: false,
      seriesState: { state: 'watching' },
      upNext: null,
    });

    await getSeriesFacts([show]);
    const known = await answer(
      await request(`/user/${USER_ID}/list/favorites/${show}${STATE}`, {
        as: USER_ID,
        method: 'DELETE',
      }),
    );
    expect(known.state.series[String(show)]).toMatchObject({
      factsKnown: true,
      seriesState: { next: { episodeNumber: 2, seasonNumber: 1 } },
      upNext: { code: 'S01E02' },
    });
  });

  it('says whether a series is In progress, stopped and snoozed ones too', async () => {
    seedUser();
    const [stopped, snoozed, watchlisted, finished] = [
      newShow(),
      newShow(),
      newShow(),
      newShow(),
    ];
    seedLibrary(USER_ID, {
      IN_PROGRESS: [stopped, snoozed],
      WATCHED: [finished],
      WATCHLIST: [watchlisted],
    });
    const pref = (show: number, prefs: Readonly<Record<string, unknown>>) => ({
      ...prefs,
      pk: `USER#${USER_ID}`,
      sk: `PREF#SERIES#${show}`,
    });
    db.seed('Lists', [
      pref(stopped, { paused: 'stop', stoppedAt: null }),
      pref(snoozed, {
        paused: 'snooze',
        pausedAt: Date.now(),
        snoozedUntil: Date.now() + 86_400_000,
      }),
    ]);
    const favourite = async (show: number) => {
      const { state } = await answer(
        await request(`/user/${USER_ID}/list/favorites${STATE}`, {
          as: USER_ID,
          body: listBody(show),
          method: 'POST',
        }),
      );
      return state.series[String(show)];
    };

    expect(await favourite(stopped)).toMatchObject({
      inProgress: true,
      library: { stopped: true, watching: false },
    });
    expect(await favourite(snoozed)).toMatchObject({
      inProgress: true,
      library: { snoozed: true, watching: true },
    });
    expect(await favourite(watchlisted)).toMatchObject({ inProgress: false });
    expect(await favourite(finished)).toMatchObject({
      inProgress: false,
      library: { finished: true },
    });
  });

  it('a prefs change: stop, snooze and resume', async () => {
    seedUser();
    const show = newShow();
    await getSeriesFacts([show]);
    seedLibrary(USER_ID, { IN_PROGRESS: [show] });
    seedWatched(USER_ID, show, [[1, 1]]);
    const prefs = async (body: unknown, query = STATE) => {
      const answered = await answer(
        await request(`/me/series/${show}/prefs${query}`, {
          as: USER_ID,
          body,
          method: 'PATCH',
        }),
      );
      return {
        ...answered,
        series: answered.state.series[String(show)],
      };
    };

    const stopped = await prefs({ paused: 'stop' });
    // the prefs as before, beside the state
    expect(stopped).toMatchObject({ paused: 'stop' });
    // set aside, not unknown: no Up next with the facts stored
    expect(stopped.series).toMatchObject({
      factsKnown: true,
      inProgress: true,
      library: { stopped: true, watching: false },
      stop: { at: { code: 'S01E01' }, stopped: true },
      upNext: null,
    });
    expect(stopped.state.counts).toMatchObject({ stopped: 1, watching: 0 });

    const snoozed = await prefs({ paused: 'snooze' });
    expect(snoozed.series).toMatchObject({
      inProgress: true,
      library: { snoozed: true, stopped: false, watching: true },
      stop: { stopped: false },
    });

    const resumed = await prefs({ paused: 'keep' });
    expect(resumed.series).toMatchObject({
      inProgress: true,
      library: { snoozed: false, stopped: false, watching: true },
      upNext: { code: 'S01E02' },
    });

    // A change that changes nothing answers the state all the same
    const unchanged = await prefs({ skip: ['S09E09'] });
    expect(unchanged).toMatchObject({ paused: 'keep' });
    expect(unchanged.series).toMatchObject({ library: { watching: true } });
  });

  it('a skip that leaves nothing to watch: the series moves to Finished', async () => {
    seedUser();
    const show = newShow();
    await getSeriesFacts([show]);
    seedLibrary(USER_ID, { IN_PROGRESS: [show] });
    seedWatched(USER_ID, show, [
      [1, 1],
      [1, 2],
    ]);

    const { state } = await answer(
      await request(`/me/series/${show}/prefs${STATE}`, {
        as: USER_ID,
        body: { skip: ['S01E03'] },
        method: 'PATCH',
      }),
    );

    expect(state.series[String(show)]).toMatchObject({
      inProgress: false,
      library: { finished: true, watching: false },
      seriesState: { state: 'finished' },
      upNext: null,
    });
  });

  it('a series’ status answers it too, for a client reading after its write', async () => {
    seedUser();
    const show = newShow();
    await getSeriesFacts([show]);
    await mark(show, [1], '');

    const response = await request(`/me/series/${show}/status${STATE}`, {
      as: USER_ID,
    });
    const { state, ...status } = await answer(response);

    expect(status).toMatchObject({ isFavorited: false, isWatchlisted: false });
    expect(state.series[String(show)]).toMatchObject({
      library: { watching: true },
      seriesState: { state: 'watching' },
      upNext: { code: 'S01E02' },
    });
    expect(state.counts).toMatchObject({ all: 1, watching: 1 });
    // without it, the status alone
    const plain = await request(`/me/series/${show}/status`, { as: USER_ID });
    expect(await plain.json()).not.toHaveProperty('state');
  });

  it('asks TMDB nothing more than the write itself does', async () => {
    seedUser();
    const plain = newShow();
    resetRequests();
    await mark(plain, [1], '');
    const asked = requestedUrls().length;

    const show = newShow();
    resetRequests();
    const { state } = await answer(await mark(show, [1]));

    expect(requestedUrls()).toHaveLength(asked);
    expect(state.series[String(show)]).toMatchObject({
      library: { watching: true },
      seriesState: { state: 'watching' },
    });
  });

  it('answers byte for byte as before without it', async () => {
    seedUser();
    // its own id: the literals below carry it
    const show = 9690;
    fakeShow({ id: show, seasons: [{ airDate: '2020-01-01', episodes: 3 }] });
    await getSeriesFacts([show]);
    seedWatched(USER_ID, show, [[1, 1]]);

    const marked = await mark(show, [2], '');
    expect(await marked.text()).toMatchInlineSnapshot(
      `"[{"source":"here","episodeAirDate":"2020-01-08T00:00:00.000Z","episodeNumber":2,"episodeStillPath":"/still-1-2.jpg","episodeTitle":"Episode 2","posterPath":"/poster-9690.jpg","runtime":30,"seasonNumber":1,"seriesId":9690,"slug":"show-9690","title":"Show 9690","userId":"01JUSERAAAAAAAAAAAAAAAAAAA","watchedAt":1794355200000,"watchProviderId":null,"watchProviderLogoPath":null,"watchProviderName":null}]"`,
    );
    const listed = await request(`/user/${USER_ID}/list/favorites`, {
      as: USER_ID,
      body: listBody(show),
      method: 'POST',
    });
    expect(await listed.text()).toMatchInlineSnapshot(`"{"message":"OK"}"`);
    const stopped = await request(`/me/series/${show}/prefs`, {
      as: USER_ID,
      body: { paused: 'stop' },
      method: 'PATCH',
    });
    expect(await stopped.text()).toMatchInlineSnapshot(
      `"{"firstTrackingAnsweredAt":null,"neverAskBefore":false,"paused":"stop","pausedAt":1794484800000,"skipped":[],"snoozedUntil":null,"stoppedAt":{"at":1794484800000,"code":"S01E02"},"waitSeason":null}"`,
    );
    // A skip of nothing TMDB lists changes nothing: the prefs as they are
    const unchanged = await request(`/me/series/${show}/prefs`, {
      as: USER_ID,
      body: { skip: ['S09E09'] },
      method: 'PATCH',
    });
    expect(await unchanged.text()).toMatchInlineSnapshot(
      `"{"firstTrackingAnsweredAt":null,"neverAskBefore":false,"paused":"stop","pausedAt":1794484800000,"skipped":[],"snoozedUntil":null,"stoppedAt":{"at":1794484800000,"code":"S01E02"},"waitSeason":null}"`,
    );
  });
});
