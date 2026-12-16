import { NETFLIX_WATCH_PROVIDER } from '@tvseri.es/constants';
import { WATCHED_BATCH_MAX } from '@tvseri.es/schemas';
import { beforeEach, describe, expect, it } from 'vitest';

import { db } from './db';
import {
  onTmdb,
  requestedUrls,
  resetRequests,
  setUpstreamConditions,
} from './fakeHttp';
import { fakeProviderCatalogue, fakeShow } from './fixtures/tmdb';
import { request } from './request';
import { seedUser, USER_ID } from './seed';

/**
 * What a show is called, its slug and poster (and an episode's title, still
 * and air date) are TMDB's on every stored row, whatever a client sends:
 * lists and History are read on public profiles. An id TMDB doesn't know is
 * refused and nothing is stored.
 */

// Module caches keep TMDB series between tests: one show id per test
let nextShow = 8100;

const newShow = () => {
  nextShow += 1;
  fakeShow({
    id: nextShow,
    name: `Real ${nextShow}`,
    seasons: [{ airDate: '2020-01-01', episodes: 3 }],
    status: 'Returning Series',
  });
  return nextShow;
};

const unknownShow = () => {
  nextShow += 1;
  onTmdb(`/tv/${nextShow}`, { status_message: 'nope' }, { status: 404 });
  return nextShow;
};

const FORGED = {
  posterPath: '/forged.jpg',
  slug: 'buy-now',
  title: 'Visit spam.example for free stuff',
};

const send = (method: string, path: string, body?: unknown) =>
  request(`/user/${USER_ID}${path}`, { as: USER_ID, body, method });

describe('adding to Favourites or the Watchlist', () => {
  it.each(['favorites', 'watchlist'])(
    'stores and returns TMDB’s title, slug, poster and status on %s, not the client’s',
    async (list) => {
      seedUser();
      const show = newShow();

      const response = await send('POST', `/list/${list}`, {
        id: show,
        ...FORGED,
        status: 'Canceled',
      });

      expect(response.status).toBe(201);
      const [item] = db
        .dump('Lists')
        .filter((row) => String(row.sk).endsWith(`#ITEM#${show}`));
      expect(item).toMatchObject({
        gsi1sk: `real ${show}`,
        posterPath: `/poster-${show}.jpg`,
        slug: `real-${show}`,
        status: 'Returning Series',
        title: `Real ${show}`,
      });
      const read = await send('GET', `/list/${list}`);
      expect(JSON.stringify(await read.json())).not.toContain('forged');
    },
  );

  it('refuses an id TMDB doesn’t know and stores nothing', async () => {
    seedUser();
    const show = unknownShow();
    const before = db.dump('Lists');

    const response = await send('POST', '/list/watchlist', {
      id: show,
      ...FORGED,
      status: 'Ended',
    });

    expect(response.status).toBe(404);
    expect(db.dump('Lists')).toEqual(before);
  });

  it('takes an add without the display fields', async () => {
    seedUser();
    const show = newShow();

    const response = await send('POST', '/list/favorites', { id: show });

    expect(response.status).toBe(201);
  });
});

const WATCHED_AT = Date.UTC(2025, 2, 1);

/** One episode as a forging client sends it to a batch */
const forgedEpisode = (
  show: number,
  episodeNumber: number,
  extra: Readonly<Record<string, unknown>> = {},
) => ({
  episode: {
    airDate: '1999-01-01',
    episodeNumber,
    runtime: 30,
    seasonNumber: 1,
    stillPath: '/forged-still.jpg',
    title: 'Forged episode title',
  },
  tvSeries: { id: show, ...FORGED },
  userId: USER_ID,
  watchedAt: WATCHED_AT,
  ...extra,
});

const watchedRowsOf = (show: number) =>
  db.dump('Watched').filter((row) => row.seriesId === show);

describe('marking episodes (POST /watched/batch)', () => {
  it('stores and answers TMDB’s show and episode, not the client’s', async () => {
    seedUser();
    const show = newShow();

    const response = await send('POST', '/watched/batch', [
      forgedEpisode(show, 1),
      forgedEpisode(show, 2),
    ]);

    expect(response.status).toBe(201);
    const answer = JSON.stringify(await response.json());
    expect(answer).not.toMatch(/forged|Forged|spam/);
    expect(watchedRowsOf(show)).toEqual([
      expect.objectContaining({
        episodeAirDate: '2020-01-01T00:00:00.000Z',
        episodeStillPath: '/still-1-1.jpg',
        episodeTitle: 'Episode 1',
        posterPath: `/poster-${show}.jpg`,
        slug: `real-${show}`,
        title: `Real ${show}`,
      }),
      expect.objectContaining({
        episodeAirDate: '2020-01-08T00:00:00.000Z',
        episodeStillPath: '/still-1-2.jpg',
        episodeTitle: 'Episode 2',
        title: `Real ${show}`,
      }),
    ]);
    const history = await send('GET', '/watched');
    expect(JSON.stringify(await history.json())).not.toMatch(
      /forged|Forged|spam/,
    );
  });

  it('refuses a batch naming an id TMDB doesn’t know and writes none of it', async () => {
    seedUser();
    const show = newShow();
    const unknown = unknownShow();
    const before = db.dump('Watched');

    const response = await send('POST', '/watched/batch', [
      forgedEpisode(show, 1),
      forgedEpisode(unknown, 1),
    ]);

    expect(response.status).toBe(404);
    expect(db.dump('Watched')).toEqual(before);
  });

  it('puts back an episode TMDB no longer lists with no text of the client’s', async () => {
    seedUser();
    const show = newShow();

    const response = await request(
      `/user/${USER_ID}/watched/batch?restore=true`,
      {
        as: USER_ID,
        body: [forgedEpisode(show, 9, { source: 'here' })],
        method: 'POST',
      },
    );

    expect(response.status).toBe(201);
    expect(watchedRowsOf(show)).toEqual([
      expect.objectContaining({
        episodeAirDate: '',
        episodeNumber: 9,
        episodeStillPath: null,
        episodeTitle: '',
        runtime: 30,
        title: `Real ${show}`,
      }),
    ]);
  });

  it('takes a batch without the display fields', async () => {
    seedUser();
    const show = newShow();

    const response = await send('POST', '/watched/batch', [
      {
        episode: { episodeNumber: 1, runtime: 30, seasonNumber: 1 },
        tvSeries: { id: show },
        userId: USER_ID,
        watchedAt: WATCHED_AT,
      },
    ]);

    expect(response.status).toBe(201);
    expect(watchedRowsOf(show)).toEqual([
      expect.objectContaining({ episodeTitle: 'Episode 1' }),
    ]);
  });
});

const withoutUser = ({ userId: _, ...row }: ReturnType<typeof forgedEpisode>) =>
  row;

const startImport = async () => {
  const response = await request('/me/imports', {
    as: USER_ID,
    method: 'POST',
  });
  return ((await response.json()) as { importId: string }).importId;
};

describe('an import batch (POST /me/imports/:id/batch)', () => {
  it('stores TMDB’s show and episode, not the client’s', async () => {
    seedUser();
    const show = newShow();
    const importId = await startImport();

    const response = await request(`/me/imports/${importId}/batch`, {
      as: USER_ID,
      body: [withoutUser(forgedEpisode(show, 1))],
      method: 'POST',
    });

    expect(response.status).toBe(201);
    expect(watchedRowsOf(show)).toEqual([
      expect.objectContaining({
        episodeStillPath: '/still-1-1.jpg',
        episodeTitle: 'Episode 1',
        posterPath: `/poster-${show}.jpg`,
        slug: `real-${show}`,
        title: `Real ${show}`,
      }),
    ]);
  });

  it('refuses a batch naming an id TMDB doesn’t know and writes none of it', async () => {
    seedUser();
    const show = newShow();
    const unknown = unknownShow();
    const importId = await startImport();
    const before = db.dump('Watched');

    const response = await request(`/me/imports/${importId}/batch`, {
      as: USER_ID,
      body: [
        withoutUser(forgedEpisode(show, 1)),
        withoutUser(forgedEpisode(unknown, 1)),
      ],
      method: 'POST',
    });

    expect(response.status).toBe(404);
    expect(db.dump('Watched')).toEqual(before);
  });
});

describe('a picked sync entry (POST /me/connections/:service/unresolved/resolve)', () => {
  it('stores TMDB’s show and episode, not the client’s', async () => {
    seedUser();
    const show = newShow();

    const response = await request(
      '/me/connections/netflix/unresolved/resolve',
      {
        as: USER_ID,
        body: { items: [withoutUser(forgedEpisode(show, 2))], keys: ['1'] },
        method: 'POST',
      },
    );

    expect(response.status).toBe(200);
    expect(watchedRowsOf(show)).toEqual([
      expect.objectContaining({
        episodeTitle: 'Episode 2',
        title: `Real ${show}`,
      }),
    ]);
  });
});

describe('what the lookups cost', () => {
  const tmdbCalls = () =>
    requestedUrls().filter((url) => url.host === 'api.themoviedb.org');

  it('reads a show and its season once for a batch, and not again for the next', async () => {
    seedUser();
    const show = newShow();
    resetRequests();

    await send('POST', '/watched/batch', [
      forgedEpisode(show, 1),
      forgedEpisode(show, 2),
      forgedEpisode(show, 3),
    ]);
    const first = tmdbCalls().map((url) => `${url.pathname}${url.search}`);
    expect(new Set(first).size).toBe(first.length);
    resetRequests();
    await send('POST', '/watched/batch', [forgedEpisode(show, 1)]);

    expect(tmdbCalls()).toEqual([]);
  });

  it('the largest import batch, each a show nobody marked: each show and season read once, the batch stored', async () => {
    seedUser();
    const shows = Array.from({ length: WATCHED_BATCH_MAX }, newShow);
    const importId = await startImport();
    resetRequests();

    const response = await request(`/me/imports/${importId}/batch`, {
      as: USER_ID,
      body: shows.map((show) => withoutUser(forgedEpisode(show, 1))),
      method: 'POST',
    });

    expect(response.status).toBe(201);
    // The show, and its touched seasons in one call: two a show, none twice
    const calls = tmdbCalls().map((url) => `${url.pathname}${url.search}`);
    expect(calls).toHaveLength(2 * shows.length);
    expect(new Set(calls).size).toBe(calls.length);
  });

  it('asks TMDB about an unknown id once, then refuses it from the stored answer', async () => {
    seedUser();
    const unknown = unknownShow();
    await send('POST', '/list/watchlist', { id: unknown });
    resetRequests();

    const response = await send('POST', '/watched/batch', [
      forgedEpisode(unknown, 1),
    ]);

    expect(response.status).toBe(404);
    expect(tmdbCalls()).toEqual([]);
  });
});

describe('where it was watched: the streaming service by id', () => {
  const FORGED_PROVIDER = {
    color: '#000000',
    logo: 'https://tracker.example/p.gif',
    logoPath: '/forged-logo.jpg',
    name: 'Visit spam.example',
  };

  beforeEach(() => {
    fakeProviderCatalogue([
      { id: 2, logoPath: '/apple.jpg', name: 'Apple TV Store' },
    ]);
  });

  it('stores and shows TMDB’s name and logo, not the client’s', async () => {
    seedUser();
    const show = newShow();

    const response = await send('POST', '/watched/batch', [
      forgedEpisode(show, 1, { watchProvider: { id: 2, ...FORGED_PROVIDER } }),
      forgedEpisode(show, 2, { watchProvider: { id: 8, ...FORGED_PROVIDER } }),
    ]);

    expect(response.status).toBe(201);
    expect(
      watchedRowsOf(show).map((row) => [
        row.watchProviderId,
        row.watchProviderName,
        row.watchProviderLogoPath,
      ]),
    ).toEqual([
      [2, 'Apple TV Store', '/apple.jpg'],
      [8, 'Netflix', NETFLIX_WATCH_PROVIDER.logoPath],
    ]);
    const history = await send('GET', '/watched');
    expect(JSON.stringify(await history.json())).not.toMatch(
      /spam|tracker|forged-logo/,
    );
  });

  it('refuses a service TMDB doesn’t list and writes none of the batch', async () => {
    seedUser();
    const show = newShow();
    const before = db.dump('Watched');

    const response = await send('POST', '/watched/batch', [
      forgedEpisode(show, 1),
      forgedEpisode(show, 2, {
        watchProvider: { id: 424_242, ...FORGED_PROVIDER },
      }),
    ]);

    expect(response.status).toBe(400);
    expect(db.dump('Watched')).toEqual(before);
  });

  it('Undo puts back a record whose service TMDB no longer lists, without it', async () => {
    seedUser();
    const show = newShow();

    const response = await send('POST', '/watched/batch?restore=true', [
      forgedEpisode(show, 1, {
        watchProvider: { id: 424_242, ...FORGED_PROVIDER },
      }),
    ]);

    expect(response.status).toBe(201);
    expect(watchedRowsOf(show)).toEqual([
      expect.objectContaining({
        watchProviderId: null,
        watchProviderLogoPath: null,
        watchProviderName: null,
      }),
    ]);
  });

  it('a season mark stores TMDB’s service too, and refuses one it doesn’t list', async () => {
    seedUser();
    const show = newShow();

    const refused = await send('POST', `/watched/series/${show}/season/1`, {
      watchProvider: { id: 424_242, ...FORGED_PROVIDER },
    });
    expect(refused.status).toBe(400);
    expect(watchedRowsOf(show)).toEqual([]);

    const marked = await send('POST', `/watched/series/${show}/season/1`, {
      watchProvider: { id: 2, ...FORGED_PROVIDER },
    });
    expect(marked.status).toBe(201);
    expect(
      new Set(watchedRowsOf(show).map((row) => row.watchProviderName)),
    ).toEqual(new Set(['Apple TV Store']));
  });

  it('an import stores TMDB’s service, not the client’s', async () => {
    seedUser();
    const show = newShow();
    const importId = await startImport();

    const response = await request(`/me/imports/${importId}/batch`, {
      as: USER_ID,
      body: [
        withoutUser(
          forgedEpisode(show, 1, {
            watchProvider: { id: 2, ...FORGED_PROVIDER },
          }),
        ),
      ],
      method: 'POST',
    });

    expect(response.status).toBe(201);
    expect(watchedRowsOf(show)[0]?.watchProviderName).toBe('Apple TV Store');
  });
});

/**
 * The web the API deploys beside still runs its previous version for a
 * while, and it sends the display fields it always did: the bodies are
 * plain objects, so whatever they carry, past the bounds they once had too,
 * is dropped and the write takes TMDB's names
 */
describe('a body from the previous web deploy', () => {
  const LONG = 'x'.repeat(5000);
  const OLD_PROVIDER = {
    color: 'not a colour',
    id: 2,
    logo: LONG,
    logoPath: 'https://tracker.example/p.gif',
    name: LONG,
  };

  beforeEach(() => {
    fakeProviderCatalogue([
      { id: 2, logoPath: '/apple.jpg', name: 'Apple TV Store' },
    ]);
  });

  it('marks, adds to a list and saves services with every old field, as TMDB names them', async () => {
    seedUser();
    const show = newShow();
    const old = forgedEpisode(show, 1, { watchProvider: OLD_PROVIDER });

    const marked = await send('POST', '/watched/batch', [
      {
        ...old,
        episode: { ...old.episode, stillPath: LONG, title: LONG },
        tvSeries: { ...old.tvSeries, posterPath: LONG, title: LONG },
      },
    ]);
    expect(marked.status).toBe(201);
    expect(watchedRowsOf(show)).toEqual([
      expect.objectContaining({
        episodeTitle: 'Episode 1',
        title: `Real ${show}`,
        watchProviderName: 'Apple TV Store',
      }),
    ]);

    const season = await send('POST', `/watched/series/${show}/season/1`, {
      watchProvider: OLD_PROVIDER,
    });
    expect(season.status).toBe(201);

    const listed = await send('POST', '/list/favorites', {
      id: show,
      posterPath: LONG,
      slug: LONG,
      status: 'Not a status',
      title: LONG,
    });
    expect(listed.status).toBe(201);
    expect(
      db.dump('Lists').find((row) => String(row.sk).endsWith(`#ITEM#${show}`)),
    ).toMatchObject({ title: `Real ${show}` });

    const saved = await request('/me/watch-providers', {
      as: USER_ID,
      body: { watchProviders: [OLD_PROVIDER] },
      method: 'PUT',
    });
    expect(saved.status).toBe(200);
    expect(
      ((await saved.json()) as { watchProviders: unknown[] }).watchProviders,
    ).toEqual([
      expect.objectContaining({
        id: 2,
        logoPath: '/apple.jpg',
        name: 'Apple TV Store',
      }),
    ]);
  });
});

describe('while TMDB can’t be asked', () => {
  it('refuses a mark of a show nobody marked this month, writing nothing (never the client’s names)', async () => {
    seedUser();
    const show = newShow();
    const before = db.dump('Watched');
    setUpstreamConditions({ outage: { retryAfter: 60, status: 429 } });

    const response = await send('POST', '/watched/batch', [
      forgedEpisode(show, 1),
    ]);

    expect(response.status).toBe(503);
    expect(db.dump('Watched')).toEqual(before);
  });
});
