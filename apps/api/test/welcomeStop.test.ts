import { SeriesPrefsSchema } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { readAnswer, readOverview } from './answer';
import { fakeShow } from './fixtures/tmdb';
import { markEpisode, unmarkEpisode } from './markEpisode';
import { request } from './request';
import { seedUser, USER_ID } from './seed';

const SHOW = 1396;

const setup = () => {
  seedUser({ username: 'calm-otter-412' });
  fakeShow({
    id: SHOW,
    seasons: [
      { airDate: '2020-01-01', episodes: 3 },
      { airDate: '2021-01-01', episodes: 3 },
    ],
  });
};

const prefs = async () =>
  readAnswer(
    await request(`/me/series/${SHOW}/prefs`, { as: USER_ID }),
    SeriesPrefsSchema,
  );

/**
 * The welcome's Stopped after S01E02 as the web's write core sends it
 * (`stop-at`): the marks, undated, and only once they all landed, the stop
 */
const stopAfterS01E02 = async () => {
  for (const episode of [1, 2]) {
    const marked = await markEpisode({
      dateUnknown: true,
      episode,
      show: SHOW,
    });
    expect(marked.status).toBe(201);
  }
  const stopped = await request(`/me/series/${SHOW}/prefs`, {
    as: USER_ID,
    body: { paused: 'stop' },
    method: 'PATCH',
  });
  expect(stopped.status).toBe(200);
};

/** Owner decision 16 Dec: a partial watch picked on Watched is history */
describe('the welcome’s stop: marks, then the stop', () => {
  it('places the stop at the last episode the marks made, undated as they are', async () => {
    setup();
    await stopAfterS01E02();
    expect(await prefs()).toMatchObject({
      paused: 'stop',
      stoppedAt: { code: 'S01E02' },
    });
  });

  it('counts it on Watched only in the setup parts', async () => {
    setup();
    await stopAfterS01E02();
    const response = await request('/me/setup', { as: USER_ID });
    expect(await response.json()).toMatchObject({
      parts: { watched: true, watching: false },
    });
  });

  it('keeps it out of every watch-this-now block', async () => {
    setup();
    await stopAfterS01E02();
    const overview = (await readOverview(
      await request('/me/overview', { as: USER_ID }),
    )) as {
      almostDone: { items: Array<{ seriesId: number }> };
      catchingUp: Array<{ seriesId: number }>;
      outNow: Array<{ seriesId: number }>;
      upNext: Array<{ seriesId: number }>;
    };
    const ids = [
      ...overview.upNext,
      ...overview.outNow,
      ...overview.catchingUp,
      ...overview.almostDone.items,
    ].map((item) => item.seriesId);
    expect(ids).not.toContain(SHOW);
  });

  // Undo as the write core sends it: the marks off, then the answer before
  // (none), which places a listed series again: this one is on no list
  it('Undo leaves a new series on no shelf and no setup part', async () => {
    setup();
    await stopAfterS01E02();
    for (const episode of [1, 2]) {
      await unmarkEpisode({ episode, show: SHOW });
    }
    await request(`/me/series/${SHOW}/prefs`, {
      as: USER_ID,
      body: { paused: null },
      method: 'PATCH',
    });
    const status = await request('/me/setup', { as: USER_ID });
    expect(await status.json()).toMatchObject({
      parts: { watched: false, watching: false },
    });
    const ids = (await (
      await request('/me/library-ids', { as: USER_ID })
    ).json()) as Record<string, ReadonlyArray<number>>;
    for (const list of ['inProgress', 'stopped', 'watched', 'watchlist']) {
      expect(ids[list], list).not.toContain(SHOW);
    }
  });

  it('is ended by a later mark of the viewer’s own', async () => {
    setup();
    await stopAfterS01E02();
    await markEpisode({ episode: 3, show: SHOW });
    expect((await prefs()).paused).not.toBe('stop');
  });

  // The order the write core keeps: a mark after the stop ends it
  it('would be ended by a mark sent after it: why the stop goes last', async () => {
    setup();
    await markEpisode({ dateUnknown: true, episode: 1, show: SHOW });
    await request(`/me/series/${SHOW}/prefs`, {
      as: USER_ID,
      body: { paused: 'stop' },
      method: 'PATCH',
    });
    await markEpisode({ dateUnknown: true, episode: 2, show: SHOW });
    expect((await prefs()).paused).not.toBe('stop');
  });
});
