import { describe, expect, it, vi } from 'vitest';

import { timeToSettle } from './fakeClock';
import { setUpstreamConditions } from './fakeHttp';
import { fakeProviderCatalogue, fakeShow } from './fixtures/tmdb';
import { request } from './request';
import { seedUser, USER_ID } from './seed';

const SHOW = 4242;

const call = (path: string, method: string, body: unknown = {}) =>
  request(`/user/${USER_ID}/watched/series/${SHOW}${path}`, {
    as: USER_ID,
    body: method === 'DELETE' ? undefined : body,
    method,
  });

const setup = () => {
  seedUser();
  fakeShow({
    id: SHOW,
    seasons: [
      { airDate: '2020-01-01', episodes: 4 },
      { airDate: '2021-01-01', episodes: 3 },
    ],
  });
};

describe('season and show marks while TMDB is down', () => {
  it('mark a season, mark the show and unmark it, all from stored data', async () => {
    setup();
    // Someone marked a season of this show before: its data is stored
    expect(
      (await call('/season/1', 'POST', { watchProvider: null })).status,
    ).toBe(201);
    expect((await call('/season/1', 'DELETE')).status).toBeLessThan(300);
    expect((await call('', 'POST', { watchProvider: null })).status).toBe(201);
    expect((await call('', 'DELETE')).status).toBeLessThan(300);

    setUpstreamConditions({ outage: { retryAfter: 60, status: 429 } });

    expect(
      (await call('/season/2', 'POST', { watchProvider: null })).status,
    ).toBe(201);
    expect((await call('', 'POST', { watchProvider: null })).status).toBe(201);
    expect((await call('/season/1', 'DELETE')).status).toBeLessThan(300);
    expect((await call('', 'DELETE')).status).toBeLessThan(300);
  });

  it('answers within about 2 s while TMDB hangs and the stored copy is old', async () => {
    setup();
    vi.useFakeTimers({
      now: new Date('2026-11-14T10:00:00Z'),
      toFake: ['setTimeout', 'clearTimeout', 'Date'],
    });
    const { value: marked } = await timeToSettle(
      () => call('/season/1', 'POST', { watchProvider: null }),
      1_000,
    );
    expect(marked.status).toBe(201);
    // Two hours on: the stored show and season are past their hour
    vi.setSystemTime(new Date('2026-11-14T12:00:00Z'));
    setUpstreamConditions({ outage: 'hang' });

    // Long enough for the hanging refresh to time out and end in this test
    const { ms, value: response } = await timeToSettle(
      () => call('/season/1', 'DELETE'),
      20_000,
    );

    expect(response.status).toBeLessThan(300);
    expect(ms).toBeLessThan(2_500);
  });

  it('an episode mark answers within about 2 s too: the show, season and service list are read from their old copies', async () => {
    setup();
    vi.useFakeTimers({
      now: new Date('2026-11-14T10:00:00Z'),
      toFake: ['setTimeout', 'clearTimeout', 'Date'],
    });
    // Watched on a service TMDB lists (not one the API names itself): its
    // list is read too, and is older than its day by the second mark
    fakeProviderCatalogue([{ id: 2, name: 'Apple TV Store' }]);
    const episode = (episodeNumber: number) => [
      {
        episode: { episodeNumber, runtime: 30, seasonNumber: 1 },
        tvSeries: { id: SHOW },
        userId: USER_ID,
        watchedAt: Date.UTC(2026, 10, 14),
        watchProvider: { id: 2 },
      },
    ];
    const batch = (episodeNumber: number) =>
      request(`/user/${USER_ID}/watched/batch`, {
        as: USER_ID,
        body: episode(episodeNumber),
        method: 'POST',
      });
    const { value: marked } = await timeToSettle(() => batch(1), 1_000);
    expect(marked.status).toBe(201);
    vi.setSystemTime(new Date('2026-11-16T12:00:00Z'));
    setUpstreamConditions({ outage: 'hang' });

    const { ms, value: response } = await timeToSettle(() => batch(2), 20_000);

    expect(response.status).toBe(201);
    expect(ms).toBeLessThan(2_500);
  });

  it('a show nobody marked before still needs TMDB', async () => {
    setup();
    setUpstreamConditions({ outage: { retryAfter: 60, status: 429 } });

    const response = await call('/season/1', 'POST', { watchProvider: null });

    expect(response.status).toBe(503);
  });
});
