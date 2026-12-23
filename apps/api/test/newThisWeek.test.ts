import { LambdaClient } from '@aws-sdk/client-lambda';
import { HOME_BUILDS_VERSION } from '@tvseri.es/constants';
import type { NewThisWeek } from '@tvseri.es/schemas';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { freshHoursLeft, storedRows } from './cacheRows';
import { db } from './db';
import {
  onTmdb,
  requestedUrls,
  resetRequests,
  setUpstreamConditions,
} from './fakeHttp';
import { request } from './request';

/**
 * Home's "New this week": what premiered (a new series or a new season) in
 * the week up to the day, today included: what is on a streaming service
 * first, the most popular first in each part.
 */

const TODAY = '2026-11-14';

const show = (id: number, extra: Record<string, unknown> = {}) => ({
  backdrop_path: `/b${id}.jpg`,
  first_air_date: '2020-01-01',
  genre_ids: [18],
  id,
  name: `Show ${id}`,
  popularity: 10,
  poster_path: `/p${id}.jpg`,
  vote_count: 100,
  ...extra,
});

const season = (n: number, airDate: string, count = 8) => ({
  air_date: airDate,
  episode_count: count,
  id: n,
  name: `Season ${n}`,
  season_number: n,
});

const details = (
  id: number,
  seasons: ReadonlyArray<ReturnType<typeof season>>,
  extra: Record<string, unknown> = {},
) => ({ ...show(id), seasons, status: 'Returning Series', ...extra });

const aired = (seasonNumber: number, episodeNumber: number, date: string) => ({
  air_date: date,
  episode_number: episodeNumber,
  id: seasonNumber * 100 + episodeNumber,
  season_number: seasonNumber,
});

const fetchNewThisWeek = async (date = TODAY) => {
  const response = await request(`/home/new-this-week?date=${date}`);
  return {
    body: (await response.json()) as NewThisWeek,
    cacheControl: response.headers.get('cache-control'),
    status: response.status,
  };
};

const ids = (body: NewThisWeek) => body.items.map((item) => item.series.id);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(`${TODAY}T10:00:00Z`));
  // the colour Lambda is down: a tile only loses the colour of its shade
  vi.spyOn(LambdaClient.prototype, 'send').mockRejectedValue(
    new Error('no Lambda in tests'),
  );

  onTmdb('/genre/tv/list', {
    genres: [
      { id: 18, name: 'Drama' },
      { id: 10765, name: 'Sci-Fi & Fantasy' },
    ],
  });

  // New series: the window is 2026-11-07 (7 days ago) to today
  onTmdb(
    '/discover/tv',
    {
      results: [
        // 7 days ago: in
        show(6, { first_air_date: '2026-11-07', popularity: 50 }),
        show(1, {
          first_air_date: '2026-11-10',
          genre_ids: [10765],
          popularity: 300,
        }),
        // the most popular, but without a backdrop: the row can't draw it
        show(11, {
          backdrop_path: null,
          first_air_date: '2026-11-13',
          popularity: 900,
        }),
        // 8 days ago and tomorrow: out (TMDB's own filter aside)
        show(7, { first_air_date: '2026-11-06', popularity: 500 }),
        show(8, { first_air_date: '2026-11-15', popularity: 400 }),
        // no poster: the row can't draw it
        show(10, {
          first_air_date: '2026-11-12',
          popularity: 250,
          poster_path: null,
        }),
      ],
    },
    {
      query: {
        'first_air_date.gte': '2026-11-07',
        'first_air_date.lte': TODAY,
      },
    },
  );
  // Shows with an episode in the window: which ones started a season in it
  onTmdb(
    '/discover/tv',
    {
      results: [
        show(2, { first_air_date: '2019-02-01', popularity: 200 }),
        show(3, { popularity: 150 }),
        show(4, { popularity: 120 }),
        show(5, { popularity: 100 }),
        show(1, { first_air_date: '2026-11-10', popularity: 300 }),
      ],
    },
    { query: { 'air_date.gte': '2026-11-07', 'air_date.lte': TODAY } },
  );

  // 2: season 3 started three days ago
  onTmdb(
    '/tv/2',
    details(
      2,
      [
        season(1, '2019-02-01'),
        season(2, '2022-03-01'),
        season(3, '2026-11-11'),
      ],
      {
        last_episode_to_air: aired(3, 2, '2026-11-12'),
        networks: [{ id: 213, name: 'Netflix' }],
      },
    ),
  );
  // 3: mid-season, the season started last month
  onTmdb('/tv/3', details(3, [season(1, '2026-10-01')]));
  // 4: season 2 starts next week (an episode of season 1 aired this week)
  onTmdb(
    '/tv/4',
    details(4, [season(1, '2026-09-01'), season(2, '2026-11-20')]),
  );
  // 5: season 4 started 8 days ago
  onTmdb(
    '/tv/5',
    details(5, [season(3, '2025-01-01'), season(4, '2026-11-06')]),
  );

  // The new series: 1 on a Chinese channel, two of eight out; 6 says nothing
  onTmdb(
    '/tv/1',
    details(1, [season(1, '2026-11-10')], {
      last_episode_to_air: aired(1, 2, '2026-11-11'),
      networks: [{ id: 999, name: 'CCTV-8' }],
    }),
  );
  onTmdb('/tv/6', details(6, []));

  onTmdb('/tv/1/images', {
    logos: [{ file_path: '/logo1.png', iso_639_1: 'en', vote_average: 5 }],
  });
  onTmdb('/tv/2/images', {
    logos: [{ file_path: '/logo2.png', iso_639_1: 'en', vote_average: 5 }],
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('GET /home/new-this-week', () => {
  it('lists what is on a service first, the most popular first in each part', async () => {
    const { body, cacheControl, status } = await fetchNewThisWeek();

    expect(status).toBe(200);
    expect(body.date).toBe(TODAY);
    // popularity: 1 (300, CCTV-8), 2 (200, Netflix), 6 (50, unknown)
    expect(ids(body)).toEqual([2, 1, 6]);
    expect(cacheControl).toContain('s-maxage=');
    expect(cacheControl).not.toBe('public, max-age=300, s-maxage=3600');
  });

  it('says its network and how much of the season that premiered is out', async () => {
    const { body } = await fetchNewThisWeek();

    const byId = new Map(body.items.map((item) => [item.series.id, item]));
    // season 3's own episodes, not the series' eighteen
    expect(byId.get(2)).toMatchObject({
      episodes: { out: 2, total: 8 },
      network: 'Netflix',
      seasonNumber: 3,
    });
    expect(byId.get(1)).toMatchObject({
      episodes: { out: 2, total: 8 },
      network: 'CCTV-8',
      seasonNumber: 1,
    });
    // what TMDB doesn't know is left out
    expect(byId.get(6)).not.toHaveProperty('episodes');
    expect(byId.get(6)).not.toHaveProperty('network');
  });

  it('carries the colour of the backdrop, for the shade of its picture', async () => {
    const backdrop = show(1).backdrop_path as string;
    db.seed('Cache', [
      {
        pk: `CACHE#detectDominantColorFromImage:v2:${backdrop}`,
        value: '#3a2210',
      },
    ]);
    const { body } = await fetchNewThisWeek();
    const first = body.items.find((item) => item.series.id === 1)!;
    expect(first.series.backdropColor).toBe('#3a2210');
    // the others' can't be detected, and they are drawn all the same
    expect(ids(body)).toEqual([2, 1, 6]);
  });

  it('keeps a tile whose facts can’t be read, without them, for an hour only', async () => {
    onTmdb('/tv/1', { status_message: 'boom' }, { status: 500 });

    const { body, cacheControl } = await fetchNewThisWeek();

    expect(ids(body)).toEqual([2, 1, 6]);
    expect(body.items[1]).not.toHaveProperty('network');
    expect(cacheControl).toBe('public, max-age=300, s-maxage=3600');
  });

  it('takes 7 days ago, never 8 days ago or tomorrow', async () => {
    const { body } = await fetchNewThisWeek();

    expect(ids(body)).toContain(6);
    expect(ids(body)).not.toContain(7);
    expect(ids(body)).not.toContain(8);
    // season 4 of show 5 started 8 days ago, season 2 of show 4 next week
    expect(ids(body)).not.toContain(5);
    expect(ids(body)).not.toContain(4);
    // a mid-season episode isn't a premiere
    expect(ids(body)).not.toContain(3);
  });

  it('leaves out a show without a poster or a backdrop: a tile is both', async () => {
    const { body } = await fetchNewThisWeek();
    expect(ids(body)).not.toContain(10);
    expect(ids(body)).not.toContain(11);
  });

  it('carries the logo, the backdrop and named genres; no logo is fine', async () => {
    const { body } = await fetchNewThisWeek();

    const first = body.items.find((item) => item.series.id === 1)!;
    expect(first.series.titleTreatmentImage).toContain('/logo1.png');
    expect(first.series.backdropImage).toContain('/b1.jpg');
    expect(first.series.posterImage).toContain('/p1.jpg');
    expect(first.series.genres.map((genre) => genre.name)).toEqual([
      'Sci-Fi & Fantasy',
    ]);
    const noLogo = body.items.find((item) => item.series.id === 6);
    expect(noLogo?.series.titleTreatmentImage).toBeFalsy();
  });

  it('holds the 12 most popular it can draw, however many it can’t', async () => {
    onTmdb(
      '/discover/tv',
      {
        // every third one, the first included, has no backdrop
        results: Array.from({ length: 20 }, (_, i) =>
          show(100 + i, {
            first_air_date: '2026-11-12',
            popularity: 100 - i,
            ...(i % 3 === 0 && { backdrop_path: null }),
          }),
        ),
      },
      { query: { 'first_air_date.gte': '2026-11-07' } },
    );
    onTmdb(
      '/discover/tv',
      { results: [] },
      { query: { 'air_date.gte': '2026-11-07' } },
    );

    const { body } = await fetchNewThisWeek();

    expect(ids(body)).toEqual([
      101, 102, 104, 105, 107, 108, 110, 111, 113, 114, 116, 117,
    ]);
  });

  it('is built once a day as new-this-week:v<version>:<date>; a warm read asks no upstream', async () => {
    await fetchNewThisWeek();
    expect(storedRows().map((row) => row.pk)).toContain(
      `CACHE#new-this-week:v${HOME_BUILDS_VERSION}:${TODAY}`,
    );
    expect(
      Math.round(freshHoursLeft(`new-this-week:v${HOME_BUILDS_VERSION}`)),
    ).toBe(24);

    resetRequests();
    const { body } = await fetchNewThisWeek();

    expect(ids(body)).toEqual([2, 1, 6]);
    expect(requestedUrls()).toHaveLength(0);
  });

  it('serves yesterday’s list, kept 30 seconds, while TMDB is down', async () => {
    vi.setSystemTime(new Date('2026-11-13T10:00:00Z'));
    onTmdb(
      '/discover/tv',
      { results: [show(1, { first_air_date: '2026-11-10' })] },
      { query: { 'first_air_date.gte': '2026-11-06' } },
    );
    await fetchNewThisWeek('2026-11-13');

    vi.setSystemTime(new Date(`${TODAY}T10:00:00Z`));
    setUpstreamConditions({ outage: { status: 503 } });
    const { body, cacheControl, status } = await fetchNewThisWeek();

    expect(status).toBe(200);
    expect(body.date).toBe('2026-11-13');
    expect(body.items.length).toBeGreaterThan(0);
    // another day's list standing in: gone from the CDN within 30 seconds
    expect(cacheControl).toBe('public, max-age=0, s-maxage=30');
  });

  it('keeps a list built while a lookup failed for an hour only', async () => {
    onTmdb('/tv/2', { status_message: 'boom' }, { status: 500 });

    const { body, cacheControl } = await fetchNewThisWeek();

    expect(ids(body)).not.toContain(2);
    expect(cacheControl).toBe('public, max-age=300, s-maxage=3600');
    expect(
      Math.round(freshHoursLeft(`new-this-week:v${HOME_BUILDS_VERSION}`)),
    ).toBe(1);
  });

  it('keeps a list built while the genre list failed for an hour only, unnamed', async () => {
    onTmdb('/genre/tv/list', { status_message: 'boom' }, { status: 500 });

    const { body, cacheControl } = await fetchNewThisWeek();

    expect(ids(body)).toContain(2);
    expect(body.items.every((item) => !item.series.genres?.length)).toBe(true);
    expect(cacheControl).toBe('public, max-age=300, s-maxage=3600');
  });

  it('takes yesterday to tomorrow only', async () => {
    expect((await fetchNewThisWeek('2026-11-01')).status).toBe(400);
  });
});
