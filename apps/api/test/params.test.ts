import { describe, expect, it } from 'vitest';

import { db } from './db';
import { onTmdb, requestedUrls, resetRequests } from './fakeHttp';
import { fakeShow } from './fixtures/tmdb';
import { request } from './request';
import { seedUser, USER_ID } from './seed';

describe('bounded id params', () => {
  it('serves a person and a network by a normal id', async () => {
    onTmdb('/person/17419', { id: 17419, name: 'Bryan Cranston' });
    onTmdb('/network/49', { id: 49, name: 'HBO' });

    expect((await request('/person/17419')).status).toBe(200);
    expect((await request('/network/49')).status).toBe(200);
  });

  it('answers a cached 404 to an id of more than 10 digits, without asking TMDB', async () => {
    onTmdb('/person/12345678901', { id: 1, name: 'Nobody' });
    onTmdb('/network/12345678901', { id: 1, name: 'Nobody' });

    for (const path of ['/person/12345678901', '/network/12345678901']) {
      resetRequests();
      const response = await request(path);
      expect(response.status).toBe(404);
      expect(response.headers.get('cache-control')).toContain('s-maxage');
      expect(requestedUrls()).toEqual([]);
    }
  });
});

describe('/user/:id/watched/count uses the validated query', () => {
  it('counts a date range and rejects nothing it used to accept', async () => {
    seedUser();
    db.seed('Watched', [
      {
        gsi2pk: `USER#${USER_ID}#WATCHED`,
        gsi2sk: Date.parse('2025-07-02T20:00:00Z'),
        pk: `USER#${USER_ID}`,
        seasonNumber: 1,
        sk: 'SERIES#1#S001#E001',
        watchedAt: Date.parse('2025-07-02T20:00:00Z'),
      },
    ]);

    const response = await request(
      `/user/${USER_ID}/watched/count?start_date=2025-07-01&end_date=2025-07-31`,
    );

    expect(await response.json()).toEqual({ count: 1 });
    expect(
      (await request(`/user/${USER_ID}/watched/count?start_date=nope`)).status,
    ).toBe(400);
  });
});

describe('mark routes: series and season numbers', () => {
  const marks = [
    ['POST', '/series/0'],
    ['POST', '/series/1/season/10000'],
    ['POST', '/series/1/season/99999999999999999999'],
    ['DELETE', '/series/12345678901'],
    ['DELETE', '/series/1/season/10000'],
  ] as const;

  it('rejects a number out of range before asking TMDB or the database', async () => {
    seedUser();
    for (const [method, path] of marks) {
      resetRequests();
      const response = await request(`/user/${USER_ID}/watched${path}`, {
        as: USER_ID,
        body: method === 'POST' ? { watchProvider: null } : undefined,
        method,
      });
      expect([method, path, response.status]).toEqual([method, path, 400]);
      expect(requestedUrls()).toEqual([]);
    }
  });
});

describe('mark routes: a season numbered by year', () => {
  it('marks it, reads it back and unmarks it', async () => {
    seedUser();
    fakeShow({
      firstSeason: 2014,
      id: 82346,
      seasons: [{ airDate: '2014-01-06', episodes: 2 }],
    });
    const path = `/user/${USER_ID}/watched/series/82346`;

    const marked = await request(`${path}/season/2014`, {
      as: USER_ID,
      body: { watchProvider: null },
      method: 'POST',
    });
    const read = (await (await request(path, { as: USER_ID })).json()) as
      | ReadonlyArray<Readonly<{ episodeNumber: number; seasonNumber: number }>>
      | Readonly<{ items: ReadonlyArray<unknown> }>;
    const unmarked = await request(`${path}/season/2014`, {
      as: USER_ID,
      method: 'DELETE',
    });

    expect(marked.status).toBe(201);
    expect(read).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ episodeNumber: 1, seasonNumber: 2014 }),
        expect.objectContaining({ episodeNumber: 2, seasonNumber: 2014 }),
      ]),
    );
    expect(unmarked.status).toBe(200);
    expect(db.dump('Watched')).toEqual([]);
  });

  it('passes validation (the show has no such season here: 404, not 400)', async () => {
    seedUser();
    for (const method of ['POST', 'DELETE'] as const) {
      const response = await request(
        `/user/${USER_ID}/watched/series/1/season/2014`,
        {
          as: USER_ID,
          body: method === 'POST' ? { watchProvider: null } : undefined,
          method,
        },
      );
      expect([method, response.status]).toEqual([method, 404]);
    }
  });
});

describe('catalogue path params', () => {
  it('rejects ids and numbers out of range before asking TMDB', async () => {
    const paths = [
      '/series/12345678901',
      '/series/0',
      '/series/1/season/10000',
      '/series/1/season/1/episode/99999',
      '/series/1/season/123456/ratings',
      '/discover/landing/genre/a-slug-that-is-much-longer-than-forty-chars/facts',
    ];
    for (const path of paths) {
      resetRequests();
      const response = await request(path);
      expect([path, response.status]).toEqual([path, 400]);
      expect(requestedUrls()).toEqual([]);
    }
  });

  // TMDB numbers some shows' seasons by year: the show page's episodes
  // asked for /series/82346/season/2014 and got a 400
  it('serves a season numbered by year', async () => {
    const episode = {
      air_date: '2014-01-06',
      episode_number: 1,
      id: 1,
      name: 'One',
      season_number: 2014,
    };
    onTmdb('/tv/82346/season/2014', {
      air_date: '2014-01-06',
      episodes: [episode],
      id: 1,
      name: '2014',
      season_number: 2014,
    });
    onTmdb('/tv/82346/season/2014/episode/1', episode);

    const season = await request('/series/82346/season/2014');
    const episodeResponse = await request(
      '/series/82346/season/2014/episode/1',
    );

    expect(season.status).toBe(200);
    expect(await season.json()).toMatchObject({ seasonNumber: 2014 });
    expect(episodeResponse.status).toBe(200);
  });

  it('never routes a season that is not digits to TMDB', async () => {
    for (const path of [
      '/series/1/season/abc/episode/1',
      '/series/1/season/1e3',
      '/series/1/season/-1',
    ]) {
      resetRequests();
      expect([path, (await request(path)).status]).toEqual([path, 404]);
      expect(requestedUrls()).toEqual([]);
    }
  });

  it('serves a normal id', async () => {
    onTmdb('/person/818/external_ids', { id: 818 });
    expect((await request('/person/818/external-ids')).status).toBe(200);
  });
});

describe('/user/:id and /user/by-username', () => {
  it('answers 404 to an id or username no one can have, without a read', async () => {
    seedUser();
    for (const path of [
      `/user/${'A'.repeat(65)}`,
      `/user/@${'a'.repeat(129)}`,
      `/user/${'A'.repeat(2000)}/watched/count`,
      `/user/by-username/${'a'.repeat(129)}`,
    ]) {
      db.calls.length = 0;
      const response = await request(path);
      expect([path.slice(0, 30), response.status, db.calls.length]).toEqual([
        path.slice(0, 30),
        404,
        0,
      ]);
    }
  });

  it('still finds a user by id, any case, and by @username', async () => {
    seedUser();
    const count = async (ref: string) =>
      (await request(`/user/${ref}/followers/count`)).status;
    expect(await count(USER_ID)).toBe(200);
    expect(await count(USER_ID.toLowerCase())).toBe(200);
    expect(await count('@user-aaaa')).toBe(200);
  });

  it('rejects a stats year that is not four digits', async () => {
    seedUser();
    expect(
      (await request(`/user/${USER_ID}/stats/2025abc/summary`)).status,
    ).toBe(400);
  });
});
