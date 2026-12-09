import { SeriesPrefsSchema, SeriesStatusSchema } from '@tvseri.es/schemas';
import { SNOOZE_MS } from '@tvseri.es/utils';
import type { SQSEvent } from 'aws-lambda';
import { describe, expect, it, vi } from 'vitest';

import { handler as scrobbleHandler } from '@/lambdas/scrobble';
import { setCacheItem } from '@/lib/db/cache';
import { endSnoozesBySync } from '@/lib/db/prefs';
import { readAnswer } from './answer';
import { db } from './db';
import { onTmdb, requestedUrls } from './fakeHttp';
import { fakeShow } from './fixtures/tmdb';
import { lambdaContext } from './lambdaContext';
import { listItem, seedWatched } from './library';
import { markEpisode } from './markEpisode';
import { request } from './request';
import { seedUser, USER_ID } from './seed';

const SHOW = 1396;

const setup = () => {
  seedUser();
  fakeShow({
    id: SHOW,
    seasons: [
      { airDate: '2020-01-01', episodes: 3 },
      { airDate: '2021-01-01', episodes: 3 },
    ],
  });
};

const patch = (body: unknown) =>
  request(`/me/series/${SHOW}/prefs`, { as: USER_ID, body, method: 'PATCH' });

const prefs = async () => {
  const response = await request(`/me/series/${SHOW}/prefs`, { as: USER_ID });
  expect(response.status).toBe(200);
  return readAnswer(response, SeriesPrefsSchema);
};

/** The TMDB reads of the show's seasons (their `append_to_response`) */
const seasonReads = () =>
  requestedUrls()
    .filter((url) => url.pathname === `/3/tv/${SHOW}`)
    .map((url) => url.searchParams.get('append_to_response') ?? '')
    .filter((append) => append.startsWith('season/'));

const EMPTY = {
  firstTrackingAnsweredAt: null,
  neverAskBefore: false,
  paused: null,
  pausedAt: null,
  skipped: [],
  snoozedUntil: null,
  stoppedAt: null,
  waitSeason: null,
};

describe('per-show prefs', () => {
  it('needs a signed-in user', async () => {
    setup();
    const response = await request(`/me/series/${SHOW}/prefs`);
    expect(response.status).toBe(401);
  });

  it('starts empty', async () => {
    setup();
    expect(await prefs()).toEqual(EMPTY);
  });

  it('skips and unskips episodes, in canonical codes', async () => {
    setup();
    const skipped = await patch({ skip: ['S2E3', 'S02E02'] });
    expect(skipped.status).toBe(200);
    expect(await readAnswer(skipped, SeriesPrefsSchema)).toMatchObject({
      skipped: ['S02E02', 'S02E03'],
    });
    expect(await prefs()).toMatchObject({ skipped: ['S02E02', 'S02E03'] });

    await patch({ unskip: ['S02E02'] });
    expect(await prefs()).toMatchObject({ skipped: ['S02E03'] });
  });

  it('keeps only skips of episodes TMDB lists, specials too', async () => {
    seedUser();
    fakeShow({
      id: SHOW,
      seasons: [
        { airDate: '2020-01-01', episodes: 3 },
        { airDate: '2021-01-01', episodes: 3 },
      ],
      specials: { airDate: '2019-12-01', episodes: 2 },
    });
    const response = await patch({
      skip: ['S01E03', 'S01E04', 'S03E01', 'S00E02', 'S00E03'],
    });
    expect(response.status).toBe(200);
    expect(await readAnswer(response, SeriesPrefsSchema)).toMatchObject({
      skipped: ['S00E02', 'S01E03'],
    });
  });

  it('keeps skips by the real episode numbers where TMDB numbers on across seasons', async () => {
    seedUser();
    // Naruto Shippuden-like: S1 = E1…E3, S2 = E4…E6
    fakeShow({
      id: SHOW,
      numberedOn: true,
      seasons: [
        { airDate: '2020-01-01', episodes: 3 },
        { airDate: '2021-01-01', episodes: 3 },
      ],
    });
    await patch({ skip: ['S02E01', 'S02E04', 'S02E06', 'S02E07'] });
    expect(await prefs()).toMatchObject({ skipped: ['S02E04', 'S02E06'] });
  });

  it('checks skips against TMDB’s real episode list, not the season’s count', async () => {
    seedUser();
    const series = fakeShow({
      id: SHOW,
      seasons: [
        { airDate: '2020-01-01', episodes: 3 },
        { airDate: '2021-01-01', episodes: 3 },
      ],
    });
    // TMDB lists season 2 as E1, E2, E4: three episodes, no E3
    const listed = [1, 2, 4].map((number) => ({
      air_date: '2021-01-01',
      episode_number: number,
      id: 900 + number,
      name: `Episode ${number}`,
      season_number: 2,
    }));
    onTmdb(`/tv/${SHOW}`, { ...series, 'season/2': { episodes: listed } });
    onTmdb(`/tv/${SHOW}/season/2`, { episodes: listed, season_number: 2 });

    await patch({ skip: ['S02E03', 'S02E04'] });
    expect(await prefs()).toMatchObject({ skipped: ['S02E04'] });
  });

  it('a stored show without first episode numbers drops no real skip', async () => {
    seedUser();
    fakeShow({
      id: SHOW,
      numberedOn: true,
      seasons: [
        { airDate: '2020-01-01', episodes: 3 },
        { airDate: '2021-01-01', episodes: 3 },
      ],
    });
    // The copy the marks stored before seasons carried their first number
    await setCacheItem(`mark-series:v1:${SHOW}`, {
      freshUntil: Date.now() + 3_600_000,
      value: {
        id: SHOW,
        seasons: [
          { numberOfEpisodes: 3, seasonNumber: 1 },
          { numberOfEpisodes: 3, seasonNumber: 2 },
        ],
      },
    });
    await patch({ skip: ['S02E01', 'S02E05'] });
    expect(await prefs()).toMatchObject({ skipped: ['S02E05'] });
  });

  it('reads several seasons in one TMDB call', async () => {
    setup();
    await patch({ skip: ['S01E01', 'S02E01', 'S00E01'] });
    // the show (its seasons bound the codes), then its seasons in one call
    expect(seasonReads()).toEqual(['season/1,season/2']);
    expect(await prefs()).toMatchObject({ skipped: ['S01E01', 'S02E01'] });
  });

  it('asks TMDB only for the show’s own seasons, whatever codes are sent', async () => {
    setup();
    const crafted = Array.from(
      { length: 200 },
      (_, index) => `S${String(index + 3).padStart(2, '0')}E01`,
    );
    const response = await patch({ skip: ['S01E01', ...crafted] });
    expect(response.status).toBe(200);
    expect(seasonReads()).toEqual(['season/1']);
    expect(await prefs()).toMatchObject({ skipped: ['S01E01'] });
  });

  it('a skip of nothing TMDB lists stores nothing; other fields still change', async () => {
    setup();
    const response = await patch({ skip: ['S09E01'] });
    expect(response.status).toBe(200);
    expect(await readAnswer(response, SeriesPrefsSchema)).toEqual(EMPTY);
    expect(
      db.dump('Lists').filter((item) => String(item.sk).startsWith('PREF#')),
    ).toEqual([]);

    await patch({ paused: 'keep', skip: ['S09E01'] });
    expect(await prefs()).toMatchObject({ paused: 'keep', skipped: [] });
  });

  it('unskips a code TMDB no longer lists', async () => {
    setup();
    db.seed('Lists', [
      {
        pk: `USER#${USER_ID}`,
        seriesId: SHOW,
        sk: `PREF#SERIES#${SHOW}`,
        skipped: new Set(['S01E01', 'S05E09']),
      },
    ]);
    await patch({ unskip: ['S05E09'] });
    expect(await prefs()).toMatchObject({ skipped: ['S01E01'] });
  });

  it('fails a skip rather than drop it when TMDB fails with nothing stored', async () => {
    seedUser();
    onTmdb(`/tv/${SHOW}`, {}, { status: 500 });
    expect((await patch({ skip: ['S01E01'] })).status).toBeGreaterThanOrEqual(
      500,
    );
  });

  it('keeps no skips of a show TMDB doesn’t know', async () => {
    seedUser();
    const response = await request('/me/series/424242/prefs', {
      as: USER_ID,
      body: { skip: ['S01E01'] },
      method: 'PATCH',
    });
    expect(response.status).toBe(200);
    expect(await readAnswer(response, SeriesPrefsSchema)).toEqual(EMPTY);
  });

  it('records the first-tracking answer, "never ask before" and Paused', async () => {
    setup();
    const before = Date.now();
    await patch({
      firstTrackingAnswered: true,
      neverAskBefore: true,
      paused: 'keep',
    });
    const result = await prefs();
    expect(result.firstTrackingAnsweredAt).toBeGreaterThanOrEqual(before);
    expect(result.neverAskBefore).toBe(true);
    expect(result.paused).toBe('keep');
    expect(result.pausedAt).toBeGreaterThanOrEqual(before);

    await patch({ neverAskBefore: false, paused: null });
    expect(await prefs()).toMatchObject({
      neverAskBefore: false,
      paused: null,
      pausedAt: null,
    });
  });

  it('rejects bad input', async () => {
    setup();
    expect((await patch({ skip: ['E5'] })).status).toBe(400);
    expect((await patch({})).status).toBe(400);
    expect((await patch({ paused: 'later' })).status).toBe(400);
    // Hide is gone: a stop is the one way out
    expect((await patch({ paused: 'hide' })).status).toBe(400);
    // the API records where, never the client
    expect(
      (await patch({ paused: 'stop', stoppedAt: { at: 1, code: 'S01E01' } }))
        .status,
    ).toBe(400);
    expect((await patch({ skip: ['S01E01'], unskip: ['S1E1'] })).status).toBe(
      400,
    );
  });

  // A season or whole-show mark leaves skips skipped: skippedFinishes.test.ts
  it('marking a skipped episode watched clears the skip', async () => {
    setup();
    await patch({ skip: ['S01E02', 'S01E03', 'S02E01'] });
    await markEpisode({ episode: 2, show: SHOW });
    expect(await prefs()).toMatchObject({ skipped: ['S01E03', 'S02E01'] });

    await request(`/user/${USER_ID}/watched/batch`, {
      as: USER_ID,
      body: [
        {
          episode: {
            airDate: '2021-01-01T00:00:00.000Z',
            episodeNumber: 1,
            runtime: 30,
            seasonNumber: 2,
            stillPath: null,
            title: 'Episode 1',
          },
          tvSeries: {
            id: SHOW,
            posterPath: '/p.jpg',
            slug: 'show',
            title: 'Show',
          },
          userId: USER_ID,
          watchedAt: Date.UTC(2024, 0, 1),
        },
      ],
      method: 'POST',
    });
    expect(await prefs()).toMatchObject({ skipped: ['S01E03'] });
  });

  it('a Plex scrobble of a skipped episode clears the skip', async () => {
    setup();
    await patch({ skip: ['S01E02', 'S01E03'] });
    onTmdb('/find/tt0000102', {
      tv_episode_results: [
        {
          air_date: '2020-01-08',
          episode_number: 2,
          id: 1,
          name: 'Episode 2',
          runtime: 30,
          season_number: 1,
          show_id: SHOW,
          still_path: null,
        },
      ],
    });
    const event = {
      Records: [
        {
          attributes: { SentTimestamp: String(Date.UTC(2024, 0, 1)) },
          body: JSON.stringify({
            metadata: { plex: { Guid: [{ id: 'imdb://tt0000102' }] } },
            userId: USER_ID,
          }),
          messageId: 'm1',
        },
      ],
    } as unknown as SQSEvent;
    expect(await scrobbleHandler(event, lambdaContext())).toEqual({
      batchItemFailures: [],
    });
    expect(await prefs()).toMatchObject({ skipped: ['S01E03'] });
  });

  it('a season mark answers in the track view with its service', async () => {
    setup();
    const response = await request(
      `/user/${USER_ID}/watched/series/${SHOW}/season/1?view=track`,
      {
        as: USER_ID,
        body: {
          watchProvider: {
            id: 8,
            logo: '',
            logoPath: '/n.jpg',
            name: 'Netflix',
          },
        },
        method: 'POST',
      },
    );
    expect(response.status).toBe(201);
    const items = (await response.json()) as Array<Record<string, unknown>>;
    expect(items).toHaveLength(3);
    expect(Object.keys(items[0]!).sort()).toEqual([
      'episodeNumber',
      'runtime',
      'seasonNumber',
      'source',
      'watchProviderLogoPath',
      'watchProviderName',
      'watchedAt',
    ]);
    expect(items[0]).toMatchObject({
      source: 'here',
      watchProviderName: 'Netflix',
    });
  });

  it('returns list status and prefs in one call', async () => {
    setup();
    await request(`/user/${USER_ID}/list/favorites`, {
      as: USER_ID,
      body: {
        id: SHOW,
        posterPath: '/p.jpg',
        slug: 'show',
        status: 'Ended',
        title: 'Show',
      },
      method: 'POST',
    });
    await patch({ skip: ['S01E01'] });
    const response = await request(`/me/series/${SHOW}/status`, {
      as: USER_ID,
    });
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(await readAnswer(response, SeriesStatusSchema)).toEqual({
      isFavorited: true,
      isWatchlisted: false,
      prefs: { ...EMPTY, skipped: ['S01E01'] },
    });
  });

  it('never shows up in list reads', async () => {
    setup();
    await patch({ paused: 'stop', skip: ['S01E01'] });
    for (const list of ['favorites', 'in_progress', 'watched', 'watchlist']) {
      const items = await request(`/user/${USER_ID}/list/${list}`, {
        as: USER_ID,
      });
      expect(await items.json()).toEqual({ items: [], nextCursor: null });
      const count = await request(`/user/${USER_ID}/list/${list}/count`, {
        as: USER_ID,
      });
      expect(await count.json()).toEqual({ count: 0 });
    }
  });

  it('Stopped and Watching again: only the prefs item changes, the Library follows', async () => {
    setup();
    db.seed('Lists', [
      listItem(USER_ID, 'IN_PROGRESS', SHOW, 500),
      listItem(USER_ID, 'FAVORITES', SHOW, 400),
    ]);
    // In progress as the lists have it: a skip places the show by its
    // watched episodes
    seedWatched(USER_ID, SHOW, [
      [1, 1],
      [1, 2],
    ]);
    await patch({ skip: ['S01E03'] });
    const listsBefore = db
      .dump('Lists')
      .filter((item) => String(item.sk).startsWith('LIST#'));

    const before = Date.now();
    const stopped = (await readAnswer(
      await patch({ paused: 'stop' }),
      SeriesPrefsSchema,
    )) as {
      paused: string;
      skipped: ReadonlyArray<string>;
      stoppedAt: { at: number; code: string };
    };
    // where: the last regular episode watched; when: the press
    expect(stopped).toMatchObject({
      paused: 'stop',
      skipped: ['S01E03'],
      stoppedAt: { code: 'S01E02' },
    });
    expect(stopped.stoppedAt.at).toBeGreaterThanOrEqual(before);
    expect(await library('watching')).toEqual([]);
    expect(await library('stopped')).toEqual([
      expect.objectContaining({
        id: SHOW,
        on: expect.objectContaining({ favourite: true, stopped: true }),
        stoppedAt: stopped.stoppedAt,
      }),
    ]);

    // Watching again is Keep; the place stays for a stop at the same spot
    expect(
      await readAnswer(await patch({ paused: 'keep' }), SeriesPrefsSchema),
    ).toMatchObject({
      paused: 'keep',
      skipped: ['S01E03'],
      stoppedAt: stopped.stoppedAt,
    });
    expect((await library('watching')).map((item) => item.id)).toEqual([SHOW]);
    expect(await library('stopped')).toEqual([]);

    expect(
      db.dump('Lists').filter((item) => String(item.sk).startsWith('LIST#')),
    ).toEqual(listsBefore);
  });

  it('a stop at the same place keeps its date; a new place is dated anew', async () => {
    setup();
    seedWatched(USER_ID, SHOW, [[1, 1]]);
    const first = (await readAnswer(
      await patch({ paused: 'stop' }),
      SeriesPrefsSchema,
    )) as {
      stoppedAt: { at: number; code: string };
    };
    await patch({ paused: null });
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(
      await readAnswer(await patch({ paused: 'stop' }), SeriesPrefsSchema),
    ).toMatchObject({
      stoppedAt: first.stoppedAt,
    });

    await markEpisode({ episode: 2, show: SHOW });
    const moved = (await readAnswer(
      await patch({ paused: 'stop' }),
      SeriesPrefsSchema,
    )) as {
      stoppedAt: { at: number; code: string };
    };
    expect(moved.stoppedAt.code).toBe('S01E02');
    expect(moved.stoppedAt.at).toBeGreaterThan(first.stoppedAt.at);
  });

  it('a stop with nothing regular watched has no place', async () => {
    setup();
    seedWatched(USER_ID, SHOW, [[0, 1]]);
    expect(
      await readAnswer(await patch({ paused: 'stop' }), SeriesPrefsSchema),
    ).toMatchObject({
      paused: 'stop',
      stoppedAt: null,
    });
  });

  it('a stop with no place stored takes it from its last watch', async () => {
    setup();
    db.seed('Lists', [
      listItem(USER_ID, 'IN_PROGRESS', SHOW, 500),
      {
        paused: 'stop',
        pausedAt: Date.UTC(2026, 0, 2),
        pk: `USER#${USER_ID}`,
        seriesId: SHOW,
        sk: `PREF#SERIES#${SHOW}`,
      },
    ]);
    seedWatched(USER_ID, SHOW, [[1, 2]], '2025-06-14T20:00:00Z');
    expect(await prefs()).toMatchObject({ paused: 'stop', stoppedAt: null });
    // its place and month from its last watch
    expect(await library('stopped')).toEqual([
      expect.objectContaining({
        id: SHOW,
        stoppedAt: { at: Date.parse('2025-06-14T20:00:00Z'), code: 'S01E02' },
      }),
    ]);
    expect(await library('watching')).toEqual([]);
  });
});

const library = async (shelf: string) =>
  (
    (await (
      await request(`/user/${USER_ID}/library/${shelf}`, { as: USER_ID })
    ).json()) as {
      items: Array<{
        id: number;
        on: Record<string, boolean>;
        stoppedAt: { at: number; code: string } | null;
      }>;
    }
  ).items;

describe('a new watch ends a stop', () => {
  const batchRow = (season: number, episode: number) => ({
    episode: {
      airDate: '2020-01-01T00:00:00.000Z',
      episodeNumber: episode,
      runtime: 30,
      seasonNumber: season,
      stillPath: null,
      title: `Episode ${episode}`,
    },
    tvSeries: { id: SHOW, posterPath: '/p.jpg', slug: 'show', title: 'Show' },
    userId: USER_ID,
    watchedAt: Date.UTC(2024, 0, 1),
  });
  const post = (path: string, body: unknown) =>
    request(`/user/${USER_ID}${path}`, { as: USER_ID, body, method: 'POST' });

  it('an episode, season, whole-show or batch mark ends it as Keep, its place kept', async () => {
    setup();
    seedWatched(USER_ID, SHOW, [[1, 1]]);
    const marks = [
      () => markEpisode({ episode: 2, show: SHOW }),
      () => post(`/watched/series/${SHOW}/season/1`, { watchProvider: null }),
      () => post(`/watched/series/${SHOW}`, { watchProvider: null }),
      () => post('/watched/batch', [batchRow(2, 1)]),
    ];
    for (const mark of marks) {
      const { stoppedAt } = (await (
        await patch({ paused: 'stop', skip: ['S02E03'] })
      ).json()) as { stoppedAt: unknown };
      expect((await mark()).status).toBe(201);
      expect(await prefs()).toMatchObject({ paused: 'keep', stoppedAt });
    }
  });

  it('the app’s Undo of a mark that ended it: unmark, then stop again at the same place and date', async () => {
    setup();
    seedWatched(USER_ID, SHOW, [[1, 1]]);
    vi.useFakeTimers({ now: Date.UTC(2026, 10, 1), toFake: ['Date'] });
    try {
      await patch({ paused: 'stop' });
      const stopped = await prefs();
      expect(stopped.stoppedAt).toEqual({
        at: Date.UTC(2026, 10, 1),
        code: 'S01E01',
      });

      vi.setSystemTime(Date.UTC(2026, 10, 5));
      expect((await post('/watched/batch', [batchRow(1, 2)])).status).toBe(201);
      expect(await prefs()).toMatchObject({ paused: 'keep' });

      vi.setSystemTime(Date.UTC(2026, 10, 6));
      const { episode, tvSeries, userId } = batchRow(1, 2);
      const unmarked = await post('/watched/batch/delete', [
        {
          episodeNumber: episode.episodeNumber,
          seasonNumber: episode.seasonNumber,
          tvSeries,
          userId,
        },
      ]);
      expect(unmarked.status).toBe(201);
      expect((await patch({ paused: 'stop' })).status).toBe(200);

      expect(await prefs()).toMatchObject({
        paused: 'stop',
        stoppedAt: stopped.stoppedAt,
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it('a stop with no place stored ends the same way', async () => {
    setup();
    db.seed('Lists', [
      {
        paused: 'stop',
        pausedAt: 1,
        pk: `USER#${USER_ID}`,
        seriesId: SHOW,
        sk: `PREF#SERIES#${SHOW}`,
      },
    ]);
    expect((await markEpisode({ episode: 1, show: SHOW })).status).toBe(201);
    expect(await prefs()).toMatchObject({ paused: 'keep' });
  });

  it('Undo putting marks back leaves it stopped', async () => {
    setup();
    await patch({ paused: 'stop' });
    const response = await post('/watched/batch?restore=true', [
      batchRow(1, 1),
    ]);
    expect(response.status).toBe(201);
    expect(await prefs()).toMatchObject({ paused: 'stop' });
  });

  it('Undo puts back an episode TMDB no longer lists, from the record alone', async () => {
    setup();
    const row = batchRow(1, 99);
    const response = await post('/watched/batch?restore=true', [
      {
        ...row,
        episode: { ...row.episode, airDate: '', stillPath: null, title: '' },
      },
    ]);
    expect(response.status).toBe(201);
    const progress = await request(
      `/user/${USER_ID}/watched/series/${SHOW}?view=progress`,
      { as: USER_ID },
    );
    expect(await progress.json()).toEqual([
      expect.objectContaining({
        episodeNumber: 99,
        runtime: 30,
        seasonNumber: 1,
      }),
    ]);
  });

  it('a special, an unmark or a Keep answer change nothing', async () => {
    setup();
    await patch({ paused: 'stop' });
    await post('/watched/batch', [batchRow(0, 1)]);
    await request(`/user/${USER_ID}/watched/series/${SHOW}/season/1`, {
      as: USER_ID,
      method: 'DELETE',
    });
    expect(await prefs()).toMatchObject({ paused: 'stop' });

    await patch({ paused: 'keep' });
    await post('/watched/batch', [batchRow(1, 2)]);
    expect(await prefs()).toMatchObject({ paused: 'keep' });
  });

  it('a show without prefs gets no prefs record', async () => {
    setup();
    await post('/watched/batch', [batchRow(1, 1)]);
    expect(
      db.dump('Lists').filter((item) => String(item.sk).startsWith('PREF#')),
    ).toEqual([]);
  });

  it('a Plex scrobble ends it', async () => {
    setup();
    await patch({ paused: 'stop' });
    onTmdb('/find/tt0000103', {
      tv_episode_results: [
        {
          air_date: '2020-01-08',
          episode_number: 2,
          id: 1,
          name: 'Episode 2',
          runtime: 30,
          season_number: 1,
          show_id: SHOW,
          still_path: null,
        },
      ],
    });
    const event = {
      Records: [
        {
          attributes: { SentTimestamp: String(Date.UTC(2024, 0, 1)) },
          body: JSON.stringify({
            metadata: { plex: { Guid: [{ id: 'imdb://tt0000103' }] } },
            userId: USER_ID,
          }),
          messageId: 'm1',
        },
      ],
    } as unknown as SQSEvent;
    expect(await scrobbleHandler(event, lambdaContext())).toEqual({
      batchItemFailures: [],
    });
    expect(await prefs()).toMatchObject({ paused: 'keep' });
  });
});

describe('Snooze', () => {
  const post = (path: string, body: unknown) =>
    request(`/user/${USER_ID}${path}`, { as: USER_ID, body, method: 'POST' });

  it('sets the show aside for 90 days from the press', async () => {
    setup();
    const response = await patch({ paused: 'snooze' });
    expect(response.status).toBe(200);
    const stored = await readAnswer(response, SeriesPrefsSchema);
    expect(stored).toMatchObject({ paused: 'snooze' });
    expect(stored.snoozedUntil).toBe(stored.pausedAt! + SNOOZE_MS);
    expect(await prefs()).toMatchObject({
      paused: 'snooze',
      snoozedUntil: stored.snoozedUntil,
    });
  });

  it('any other answer, or none, drops the snooze’s end', async () => {
    setup();
    for (const paused of ['stop', 'keep', null] as const) {
      await patch({ paused: 'snooze' });
      await patch({ paused });
      expect(await prefs()).toMatchObject({ paused, snoozedUntil: null });
    }
  });

  it('a new watch ends it as Keep; Undo putting marks back doesn’t', async () => {
    setup();
    await patch({ paused: 'snooze' });
    await post('/watched/batch?restore=true', [
      {
        episode: {
          airDate: '2020-01-01T00:00:00.000Z',
          episodeNumber: 1,
          runtime: 30,
          seasonNumber: 1,
          stillPath: null,
          title: 'Episode 1',
        },
        tvSeries: {
          id: SHOW,
          posterPath: '/p.jpg',
          slug: 'show',
          title: 'Show',
        },
        userId: USER_ID,
        watchedAt: Date.UTC(2024, 0, 1),
      },
    ]);
    expect(await prefs()).toMatchObject({ paused: 'snooze' });
    expect((await markEpisode({ episode: 2, show: SHOW })).status).toBe(201);
    expect(await prefs()).toMatchObject({ paused: 'keep', snoozedUntil: null });
  });

  it('a service sync ends it only with a watch dated after the press', async () => {
    setup();
    const { pausedAt } = await readAnswer(
      await patch({ paused: 'snooze' }),
      SeriesPrefsSchema,
    );
    const watch = (watchedAt: number, seasonNumber = 1) => ({
      episodeNumber: 1,
      seasonNumber,
      seriesId: SHOW,
      userId: USER_ID,
      watchedAt,
    });
    // history from before the press, and a special after it
    await endSnoozesBySync([watch(pausedAt! - 1), watch(pausedAt! + 1, 0)]);
    expect(await prefs()).toMatchObject({ paused: 'snooze' });
    await endSnoozesBySync([watch(pausedAt! + 1)]);
    expect(await prefs()).toMatchObject({ paused: 'keep', snoozedUntil: null });
  });

  it('a sync of a show without a snooze writes nothing', async () => {
    setup();
    await endSnoozesBySync([
      {
        episodeNumber: 1,
        seasonNumber: 1,
        seriesId: SHOW,
        userId: USER_ID,
        watchedAt: Date.now(),
      },
    ]);
    expect(
      db.dump('Lists').filter((item) => String(item.sk).startsWith('PREF#')),
    ).toEqual([]);
  });
});

describe('Wait to binge', () => {
  const WEEKLY = 1400;
  const waitPatch = (body: unknown) =>
    request(`/me/series/${WEEKLY}/prefs`, {
      as: USER_ID,
      body,
      method: 'PATCH',
    });
  const weekly = ({ finale = true } = {}) => {
    seedUser();
    // S2: ten weekly episodes from Fri Oct 16, 2026; the tenth Fri Dec 18
    fakeShow({
      id: WEEKLY,
      seasons: [
        { airDate: '2025-01-01', episodes: 3, finale: true },
        { airDate: '2026-10-16', episodes: 10, finale },
      ],
      status: 'Returning Series',
    });
  };

  it('waits for a season until its binge day, kept with when it was chosen', async () => {
    weekly();
    const before = Date.now();
    const response = await waitPatch({ waitSeason: 2 });
    expect(response.status).toBe(200);
    const { waitSeason } = (await readAnswer(response, SeriesPrefsSchema)) as {
      waitSeason: { season: number; until: string | null; at: number };
    };
    expect(waitSeason).toMatchObject({ season: 2, until: '2026-12-18' });
    expect(waitSeason.at).toBeGreaterThanOrEqual(before);

    const status = await request(`/me/series/${WEEKLY}/status`, {
      as: USER_ID,
    });
    expect(await readAnswer(status, SeriesStatusSchema)).toMatchObject({
      prefs: { waitSeason: { season: 2, until: '2026-12-18' } },
    });
  });

  it('keeps no date while TMDB doesn’t say the last listed episode ends the season', async () => {
    weekly({ finale: false });
    const response = await waitPatch({ waitSeason: 2 });
    expect(await readAnswer(response, SeriesPrefsSchema)).toMatchObject({
      waitSeason: { season: 2, until: null },
    });
  });

  it('B again (or Undo) stops waiting', async () => {
    weekly();
    await waitPatch({ waitSeason: 2 });
    const response = await waitPatch({ waitSeason: null });
    expect(await readAnswer(response, SeriesPrefsSchema)).toMatchObject({
      waitSeason: null,
    });
  });

  it('a stop ends the wait in the same write (a stopped show waits for nothing)', async () => {
    weekly();
    await waitPatch({ waitSeason: 2 });
    expect(
      await readAnswer(await waitPatch({ paused: 'stop' }), SeriesPrefsSchema),
    ).toMatchObject({
      paused: 'stop',
      waitSeason: null,
    });
  });

  it('answers 503 (try again) when TMDB fails with no facts stored, not "no such season"', async () => {
    seedUser();
    onTmdb(`/tv/${WEEKLY}`, {}, { status: 500 });
    expect((await waitPatch({ waitSeason: 2 })).status).toBe(503);
  });

  it('refuses a season the show doesn’t have, or no number', async () => {
    weekly();
    expect((await waitPatch({ waitSeason: 7 })).status).toBe(400);
    expect((await waitPatch({ waitSeason: 0 })).status).toBe(400);
    expect((await waitPatch({ waitSeason: 'S2' })).status).toBe(400);
  });
});
