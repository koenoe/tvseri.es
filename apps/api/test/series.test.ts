import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from './db';
import { onGet, onTmdb, requestedUrls, resetRequests } from './fakeHttp';
import { fakeShow } from './fixtures/tmdb';
import { request } from './request';

describe('show ids', () => {
  it('exposes the IMDb id of a show', async () => {
    fakeShow({
      extra: { external_ids: { imdb_id: 'tt0903747', tvdb_id: 81189 } },
      id: 1396,
      seasons: [{ airDate: '2008-01-20', episodes: 7 }],
    });

    const body = (await (await request('/series/1396')).json()) as Record<
      string,
      unknown
    >;

    expect(body.externalIds).toEqual({ imdbId: 'tt0903747' });
  });

  it('has a null IMDb id when TMDB knows none', async () => {
    fakeShow({
      extra: { external_ids: { imdb_id: '' } },
      id: 5,
      seasons: [{ airDate: '2008-01-20', episodes: 1 }],
    });
    fakeShow({ id: 6, seasons: [{ airDate: '2008-01-20', episodes: 1 }] });

    for (const id of [5, 6]) {
      const body = (await (await request(`/series/${id}`)).json()) as Record<
        string,
        unknown
      >;
      expect(body.externalIds).toEqual({ imdbId: null });
    }
  });

  it('asks TMDB for the ids in the same request as the show', async () => {
    fakeShow({ id: 7, seasons: [{ airDate: '2008-01-20', episodes: 1 }] });
    onTmdb(
      '/tv/7',
      { id: 7, name: 'Seven' },
      {
        query: {
          append_to_response: 'external_ids,content_ratings,watch/providers',
        },
      },
    );

    const body = (await (await request('/series/7')).json()) as {
      title: string;
    };

    expect(body.title).toBe('Seven');
  });

  it('lists per-season episode counts, aired and total', async () => {
    fakeShow({
      id: 8,
      seasons: [
        { airDate: '2020-01-01', episodes: 10 },
        { airDate: '2021-01-01', aired: 4, episodes: 10 },
      ],
      status: 'Returning Series',
    });

    const body = (await (await request('/series/8')).json()) as {
      seasons: Array<{
        numberOfAiredEpisodes: number;
        numberOfEpisodes: number;
      }>;
    };
    const season = (await (await request('/series/8/season/2')).json()) as {
      numberOfAiredEpisodes: number;
      numberOfEpisodes: number;
    };

    expect(
      body.seasons.map((s) => [s.numberOfEpisodes, s.numberOfAiredEpisodes]),
    ).toEqual([
      [10, 10],
      [10, 4],
    ]);
    expect([season.numberOfEpisodes, season.numberOfAiredEpisodes]).toEqual([
      10, 4,
    ]);
  });
});

describe('specials (season 0) beside the seasons', () => {
  type Body = {
    numberOfAiredEpisodes: number;
    numberOfEpisodes: number;
    seasons: Array<{ seasonNumber: number }>;
    specials?: {
      airDate: string;
      numberOfAiredEpisodes: number;
      numberOfEpisodes: number;
      seasonNumber: number;
      title: string;
    };
  };
  const show = async (id: number) =>
    (await (await request(`/series/${id}`)).json()) as Body;

  it('answers them as `specials`, never in `seasons` or the show totals', async () => {
    fakeShow({
      id: 4801,
      seasons: [{ airDate: '2020-01-01', episodes: 4 }],
      specials: { airDate: '2020-06-01', episodes: 3 },
    });
    const body = await show(4801);
    expect(body.seasons.map((season) => season.seasonNumber)).toEqual([1]);
    expect(body.numberOfAiredEpisodes).toBe(4);
    expect(body.specials).toMatchObject({
      airDate: '2020-06-01T00:00:00.000Z',
      numberOfAiredEpisodes: 3,
      numberOfEpisodes: 3,
      seasonNumber: 0,
      title: 'Specials',
    });
  });

  it('has none without a season 0', async () => {
    fakeShow({ id: 4802, seasons: [{ airDate: '2020-01-01', episodes: 4 }] });
    expect(await show(4802)).not.toHaveProperty('specials');
  });

  it('counts none aired before the first special airs', async () => {
    fakeShow({
      id: 4803,
      seasons: [{ airDate: '2020-01-01', episodes: 4 }],
      specials: { airDate: '2099-12-24', episodes: 1 },
    });
    expect((await show(4803)).specials).toMatchObject({
      numberOfAiredEpisodes: 0,
      numberOfEpisodes: 1,
    });
  });
});

describe('episode credits', () => {
  const setup = () => {
    fakeShow({ id: 9, seasons: [{ airDate: '2020-01-01', episodes: 2 }] });
    onTmdb(
      '/tv/9/season/1/episode/2',
      {
        air_date: '2020-01-08',
        credits: {
          crew: [
            { id: 30, job: 'Director', name: 'Dir Ector', profile_path: null },
          ],
          guest_stars: [
            {
              character: 'Uncle Jimmy',
              id: 20,
              name: 'Guest Star',
              profile_path: '/gs.jpg',
            },
          ],
        },
        episode_number: 2,
        id: 90102,
        name: 'Two',
        runtime: 30,
        season_number: 1,
      },
      { query: { append_to_response: 'credits' } },
    );
  };

  it('adds guest stars and crew with ?view=credits', async () => {
    setup();

    const body = (await (
      await request('/series/9/season/1/episode/2?view=credits')
    ).json()) as Record<string, unknown>;

    expect(body.title).toBe('Two');
    expect(body.credits).toEqual({
      crew: [
        {
          character: '',
          id: 30,
          image: '',
          job: 'Director',
          name: 'Dir Ector',
        },
      ],
      guestStars: [
        {
          character: 'Uncle Jimmy',
          id: 20,
          image: expect.stringContaining('/gs.jpg'),
          job: '',
          name: 'Guest Star',
        },
      ],
    });
  });

  it('leaves the response without ?view exactly as it was', async () => {
    setup();

    const body = (await (
      await request('/series/9/season/1/episode/2')
    ).json()) as Record<string, unknown>;

    expect(Object.keys(body).sort()).toEqual([
      'airDate',
      'description',
      'episodeNumber',
      'hasAired',
      'id',
      'runtime',
      'seasonNumber',
      'stillImage',
      'stillPath',
      'title',
    ]);
  });

  it('rejects an unknown view', async () => {
    setup();

    expect(
      (await request('/series/9/season/1/episode/2?view=cast')).status,
    ).toBe(400);
  });

  it('is a 404 for an unknown episode', async () => {
    expect(
      (await request('/series/9/season/1/episode/9?view=credits')).status,
    ).toBe(404);
  });
});

describe('episode IMDb ratings', () => {
  const OMDB = 'https://www.omdbapi.com/';
  const setup = () =>
    fakeShow({
      extra: { external_ids: { imdb_id: 'tt0903747' } },
      id: 10,
      seasons: [{ airDate: '2020-01-01', episodes: 3 }],
    });
  const omdbSeason = {
    Episodes: [
      { Episode: '1', imdbRating: '9.6' },
      { Episode: '2', imdbRating: 'N/A' },
    ],
    Response: 'True',
    Season: '1',
  };
  const ratings = async () => {
    const response = await request('/series/10/season/1/ratings');
    return {
      body: (await response.json()) as unknown,
      cacheControl: response.headers.get('cache-control'),
      status: response.status,
    };
  };
  const cacheRows = () =>
    db.dump('Cache').filter((item) => String(item.pk).includes('omdb:v2'));

  /** Days a stored rating stays fresh (it is kept longer, to stand in) */
  const freshDays = (row: Record<string, unknown> | undefined) =>
    ((JSON.parse(String(row?.value)) as { freshUntil: number }).freshUntil -
      Date.now()) /
    86_400_000;

  it('maps one OMDb season call to ratings by episode number', async () => {
    setup();
    onGet(OMDB, omdbSeason, {
      query: { apikey: 'test-omdb', i: 'tt0903747', Season: '1' },
    });

    const { body, cacheControl } = await ratings();

    expect(body).toEqual({
      ratings: { 1: { imdbRating: 9.6 }, 2: { imdbRating: null } },
    });
    expect(cacheControl).toContain('s-maxage=604800');
  });

  it('caches a found season for 14 days under omdb:v2:<imdbId>:<season>', async () => {
    setup();
    onGet(OMDB, omdbSeason);

    await ratings();

    const [row] = cacheRows();
    expect(row?.pk).toBe('CACHE#omdb:v2:tt0903747:1');
    expect(Math.round(freshDays(row))).toBe(14);
  });

  it('caches a season OMDb does not know for 1 day', async () => {
    setup();
    onGet(OMDB, { Error: 'Series or season not found!', Response: 'False' });

    expect((await ratings()).body).toEqual({ ratings: {} });

    const [row] = cacheRows();
    expect(Math.round(freshDays(row))).toBe(1);
  });

  it('never caches a reached request limit and does not let the CDN keep it', async () => {
    setup();
    onGet(
      OMDB,
      { Error: 'Request limit reached!', Response: 'False' },
      { status: 401 },
    );

    const result = await ratings();

    expect(result.status).toBe(200);
    expect(result.body).toEqual({ ratings: {} });
    expect(result.cacheControl).toBe('no-store');
    expect(cacheRows()).toEqual([]);
  });

  it('gives empty ratings when OMDb is unreachable (a 500)', async () => {
    setup();
    onGet(OMDB, { Error: 'boom' }, { status: 500 });

    const result = await ratings();

    expect(result.status).toBe(200);
    expect(result.body).toEqual({ ratings: {} });
    expect(cacheRows()).toEqual([]);
  });

  it('gives empty ratings for a show without an IMDb id, without calling OMDb', async () => {
    fakeShow({ id: 10, seasons: [{ airDate: '2020-01-01', episodes: 1 }] });

    expect((await ratings()).body).toEqual({ ratings: {} });
  });

  it('is a 404 for an unknown show', async () => {
    expect((await request('/series/999/season/1/ratings')).status).toBe(404);
  });
});

describe('GET /series/:id/runtimes', () => {
  const seasonWith = (runtimes: ReadonlyArray<number | null>) => ({
    episodes: runtimes.map((runtime, index) => ({
      episode_number: index + 1,
      runtime,
    })),
  });

  it("reads seasons 1-17 with the series' own read, the rest in one call per 20", async () => {
    const seasons = Array.from({ length: 23 }, (_, index) => ({
      airDate: `${2000 + index}-01-01`,
      episodes: 2,
    }));
    const series = fakeShow({
      id: 456,
      seasons,
      specials: { airDate: '1999-12-17', episodes: 3 },
    });
    const first = Array.from(
      { length: 17 },
      (_, index) => `season/${index + 1}`,
    );
    onTmdb(
      '/tv/456',
      {
        ...series,
        ...Object.fromEntries(first.map((key) => [key, seasonWith([22, 23])])),
      },
      {
        query: {
          append_to_response: [
            'external_ids,content_ratings,watch/providers',
            ...first,
          ].join(','),
        },
      },
    );
    onTmdb(
      '/tv/456',
      {
        'season/18': seasonWith([22, 23]),
        'season/19': seasonWith([22, 23]),
        'season/20': seasonWith([22, 23]),
        'season/21': seasonWith([21, null]),
        'season/22': seasonWith([30, 31]),
        'season/23': seasonWith([]),
      },
      {
        query: {
          append_to_response:
            'season/18,season/19,season/20,season/21,season/22,season/23',
        },
      },
    );

    const response = await request('/series/456/runtimes');
    const body = (await response.json()) as Record<string, number[]>;

    expect(response.headers.get('cache-control')).toContain('max-age=');
    expect(Object.keys(body)).toHaveLength(23);
    expect(body['0']).toBeUndefined();
    expect(body['1']).toEqual([22, 23]);
    expect(body['20']).toEqual([22, 23]);
    expect(body['21']).toEqual([21, 0]);
    expect(body['22']).toEqual([30, 31]);
    expect(body['23']).toEqual([]);
    const seasonCalls = requestedUrls().filter((url) =>
      /^\/3\/tv\/456\/season\//.test(url.pathname),
    );
    expect(seasonCalls).toHaveLength(0);
    expect(
      requestedUrls().filter((url) => url.pathname === '/3/tv/456'),
    ).toHaveLength(2);
  });

  it('is a 404 for an unknown show', async () => {
    const response = await request('/series/987654/runtimes');
    expect(response.status).toBe(404);
  });
});

describe('GET /series/:id/credits', () => {
  it('serves the cast with a photo and the whole crew, by department and job', async () => {
    onTmdb('/tv/77/aggregate_credits', {
      cast: [
        { id: 1, name: 'Faceless', order: 1, roles: [] },
        {
          id: 2,
          name: 'Jeremy Allen White',
          order: 0,
          profile_path: '/white.jpg',
          roles: [{ character: 'Carmy', episode_count: 28 }],
          total_episode_count: 28,
        },
      ],
      crew: [
        {
          department: 'Directing',
          id: 3,
          jobs: [{ episode_count: 12, job: 'Director' }],
          name: 'Faceless Director',
          total_episode_count: 12,
        },
      ],
      id: 77,
    });

    const body = (await (await request('/series/77/credits')).json()) as {
      cast: Array<{ id: number }>;
      crew: unknown[];
    };

    expect(body.cast.map((person) => person.id)).toEqual([2]);
    expect(body.crew).toEqual([
      {
        department: 'Directing',
        id: 3,
        image: '',
        jobs: [{ episodes: 12, job: 'Director' }],
        name: 'Faceless Director',
        numberOfEpisodes: 12,
        slug: 'faceless-director',
      },
    ]);
  });
});

describe('next season', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-02T12:00:00Z'));
  });

  const nextSeasonOf = async (id: number) =>
    ((await (await request(`/series/${id}`)).json()) as Record<string, unknown>)
      .nextSeason;

  const dated = (seasonNumber: number, airDate: string) => ({
    air_date: airDate,
    episode_number: 1,
    id: 9,
    name: 'E',
    season_number: seasonNumber,
  });

  it('says when a returning show with no date is probably back: the calendar’s estimate', async () => {
    // The White Lotus: Jul 2021, Oct 2022, Feb 2025; S04 not listed
    fakeShow({
      extra: { networks: [{ id: 49, logo_path: null, name: 'HBO' }] },
      id: 111_803,
      seasons: [
        { airDate: '2021-07-11', episodes: 6 },
        { airDate: '2022-10-30', episodes: 7 },
        { airDate: '2025-02-16', episodes: 8 },
      ],
      status: 'Returning Series',
    });

    expect(await nextSeasonOf(111_803)).toEqual({
      estimate: {
        basis: { count: 2, kind: 'gaps', max: 28, min: 16 },
        centre: '2026-12',
        confidence: 'low',
        late: false,
        window: { from: '2027-01', to: '2027-06' },
      },
      season: 4,
    });
  });

  it('says why there is none when the gaps are too far apart', async () => {
    fakeShow({
      id: 97_546,
      seasons: [
        { airDate: '2020-08-14', episodes: 10 },
        { airDate: '2021-07-23', episodes: 12 },
        { airDate: '2023-03-14', episodes: 12 },
        { airDate: '2026-08-04', episodes: 10 },
      ],
      status: 'Returning Series',
    });

    expect(await nextSeasonOf(97_546)).toEqual({
      estimate: null,
      irregular: { max: 41, min: 11 },
      season: 5,
    });
  });

  it('gives the date once TMDB has one: for the coming season, or its first episode', async () => {
    // S03 listed with a date, no next episode yet
    fakeShow({
      id: 41,
      seasons: [
        { airDate: '2024-01-01', episodes: 8 },
        { airDate: '2025-01-01', episodes: 8 },
        { airDate: '2027-01-28', aired: 0, episodes: 8 },
      ],
      status: 'Returning Series',
    });
    // S03's first episode dated
    fakeShow({
      extra: { next_episode_to_air: dated(3, '2027-01-28') },
      id: 42,
      seasons: [
        { airDate: '2024-01-01', episodes: 8 },
        { airDate: '2025-01-01', episodes: 8 },
      ],
      status: 'Returning Series',
    });

    expect(await nextSeasonOf(41)).toEqual({ date: '2027-01-28', season: 3 });
    expect(await nextSeasonOf(42)).toEqual({ date: '2027-01-28', season: 3 });
  });

  it('has none while the rest of a split season is still to come', async () => {
    // S02 stopped after 4 of 8 with no date for the rest
    fakeShow({
      id: 43,
      seasons: [
        { airDate: '2024-01-01', episodes: 8 },
        { airDate: '2025-09-01', aired: 4, episodes: 8 },
      ],
      status: 'Returning Series',
    });

    expect(await nextSeasonOf(43)).toBeUndefined();
  });

  it('has none for a show that is over, or mid-season with its next episode dated', async () => {
    fakeShow({
      id: 31,
      seasons: [
        { airDate: '2020-01-01', episodes: 8 },
        { airDate: '2021-01-01', episodes: 8 },
      ],
      status: 'Ended',
    });
    fakeShow({
      extra: {
        next_episode_to_air: { ...dated(2, '2026-12-09'), episode_number: 5 },
      },
      id: 32,
      seasons: [
        { airDate: '2020-01-01', episodes: 8 },
        { airDate: '2026-11-04', aired: 4, episodes: 8 },
      ],
      status: 'Returning Series',
    });

    expect(await nextSeasonOf(31)).toBeUndefined();
    expect(await nextSeasonOf(32)).toBeUndefined();
  });
});

describe('airing binge', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-02T12:00:00Z'));
  });

  const episode = (episodeNumber: number, airDate: string) => ({
    air_date: airDate,
    episode_number: episodeNumber,
    id: episodeNumber,
    name: 'E',
    season_number: 1,
  });

  /** Tulsa King S4's shape: ten weekly from Fri Oct 16, 2026, seven out */
  const airing = (id: number) =>
    fakeShow({
      extra: {
        last_episode_to_air: episode(7, '2026-11-27'),
        next_episode_to_air: episode(8, '2026-12-04'),
      },
      id,
      seasons: [{ airDate: '2026-10-16', episodes: 10, finale: true }],
      status: 'Returning Series',
    });

  const bingeOf = async (id: number) =>
    (await request(`/series/${id}/binge`)).json();

  /** TMDB's details calls (`/3/tv/:id`, appended seasons included) */
  const detailsCalls = () =>
    requestedUrls().filter((url) => /^\/3\/tv\/\d+$/.test(url.pathname));
  const seasonCalls = () =>
    requestedUrls().filter((url) => url.pathname.includes('/season/'));

  it('is the airing season a member can wait out, with the day all of it is out', async () => {
    airing(6300);
    expect(await bingeOf(6300)).toEqual({
      count: 10,
      date: '2026-12-18',
      season: 1,
    });
  });

  it('makes no TMDB call once the facts and the season are stored', async () => {
    airing(6301);
    resetRequests();
    await bingeOf(6301);
    // cold: the facts' one details call and the one season
    expect(detailsCalls()).toHaveLength(1);
    expect(seasonCalls().map((url) => url.pathname)).toEqual([
      '/3/tv/6301/season/1',
    ]);
    resetRequests();
    expect(await bingeOf(6301)).toEqual({
      count: 10,
      date: '2026-12-18',
      season: 1,
    });
    expect(requestedUrls()).toEqual([]);
  });

  it('costs one details call of its own only while the facts are cold', async () => {
    // The series answer's copy stands in only for a minute (the page's
    // other reads): past that, each CDN miss of it is a call. The binge
    // reads the stored facts the calendar and Library share.
    airing(6305);
    resetRequests();
    await request('/series/6305');
    await bingeOf(6305);
    expect(detailsCalls()).toHaveLength(2);

    resetRequests();
    vi.setSystemTime(Date.now() + 61_000);
    await request('/series/6305');
    await bingeOf(6305);
    expect(detailsCalls()).toHaveLength(1);
    expect(seasonCalls()).toEqual([]);
  });

  it('is not in the series answer: a card’s read stays one TMDB call', async () => {
    airing(6306);
    resetRequests();
    const body = (await (await request('/series/6306')).json()) as Record<
      string,
      unknown
    >;
    expect(body).not.toHaveProperty('airingBinge');
    expect(requestedUrls().map((url) => url.pathname)).toEqual(['/3/tv/6306']);
  });

  it('is null when the season read fails cold', async () => {
    airing(6304);
    onTmdb('/tv/6304/season/1', { status_message: 'boom' }, { status: 500 });
    const response = await request('/series/6304/binge');
    expect(response.status).toBe(200);
    expect(await response.json()).toBeNull();
  });

  it('is a retryable 503, never cached, when TMDB fails with no facts stored', async () => {
    onTmdb('/tv/6307', { status_message: 'boom' }, { status: 500 });
    const response = await request('/series/6307/binge');
    expect(response.status).toBe(503);
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  it('is null for a show that is over, without reading a season', async () => {
    fakeShow({
      id: 6302,
      seasons: [{ airDate: '2020-01-01', episodes: 8 }],
      status: 'Ended',
    });
    resetRequests();
    expect(await bingeOf(6302)).toBeNull();
    expect(seasonCalls()).toEqual([]);
  });

  it('is null once the airing season is all out', async () => {
    fakeShow({
      id: 6303,
      seasons: [{ airDate: '2026-09-25', episodes: 10, finale: true }],
      status: 'Returning Series',
    });
    expect(await bingeOf(6303)).toBeNull();
  });
});
