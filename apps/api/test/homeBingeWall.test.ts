import { LambdaClient } from '@aws-sdk/client-lambda';
import { HOME_MOMENTS_VERSION } from '@tvseri.es/constants';
import { type BingeWalls, BingeWallsSchema } from '@tvseri.es/schemas';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { preferredImagesPk } from '@/lib/db/preferredImages/keys';

import { readAnswer } from './answer';
import { db } from './db';
import { onTmdb, requestedUrls, resetRequests } from './fakeHttp';
import { fakeShow } from './fixtures/tmdb';
import { request } from './request';
import { seedUser, USER_ID } from './seed';

/** Seams: the two routes, over the fake TMDB and the in-memory tables */

const DATE = '2026-11-12';

/** The DominantColor Lambda finds one colour in every backdrop */
const detectColors = () =>
  vi.spyOn(LambdaClient.prototype, 'send').mockImplementation(async () => ({
    Payload: new TextEncoder().encode(JSON.stringify({ color: '#1a2b3c' })),
  }));

/** A series that is over, with a picture, `seasons` long */
const series = (
  id: number,
  seasons: ReadonlyArray<Readonly<{ episodes: number; runtime: number }>>,
  extra: Record<string, unknown> = {},
) =>
  fakeShow({
    extra: {
      backdrop_path: `/b${id}.jpg`,
      images: {
        backdrops: [],
        logos: [
          {
            aspect_ratio: 2.5,
            file_path: `/logo${id}.png`,
            height: 200,
            iso_639_1: 'en',
            vote_average: 5,
            width: 500,
          },
        ],
      },
      ...extra,
    },
    id,
    seasons: seasons.map((season, index) => ({
      airDate: `${2010 + index}-01-01`,
      ...season,
    })),
  });

const pool = (...ids: ReadonlyArray<number>) =>
  onTmdb('/discover/tv', {
    results: ids.map((id) => ({ id, name: `Show ${id}` })),
    total_pages: 1,
  });

const TONIGHT = [{ episodes: 3, runtime: 60 }];
const WEEKEND = [{ episodes: 8, runtime: 60 }];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(`${DATE}T10:00:00Z`));
  detectColors();
});

afterEach(() => {
  vi.restoreAllMocks();
});

const wallsOf = ({ walls }: BingeWalls) =>
  Object.fromEntries(
    walls.map(({ key, picks }) => [
      key,
      picks.map((pick) => pick.series.id).sort((a, b) => a - b),
    ]),
  );

describe('GET /home/binge-wall', () => {
  const read = async (date = DATE) => {
    const response = await request(`/home/binge-wall?date=${date}`);
    return {
      body: await readAnswer(response, BingeWallsSchema),
      cacheControl: response.headers.get('cache-control'),
      status: response.status,
    };
  };

  it('sorts well-loved series onto the walls their length fits, shortest first', async () => {
    for (const id of [1, 2, 3]) series(id, TONIGHT);
    for (const id of [11, 12, 13]) series(id, WEEKEND);
    pool(11, 1, 12, 2, 13, 3);

    const { body, cacheControl } = await read();

    expect(body.date).toBe(DATE);
    expect(body.walls.map(({ key }) => key)).toEqual(['tonight', 'weekend']);
    expect(wallsOf(body)).toEqual({
      tonight: [1, 2, 3],
      weekend: [11, 12, 13],
    });
    expect(cacheControl).toContain('s-maxage=604800');
    expect(db.dump('Cache').map((item) => item.pk)).toContain(
      `CACHE#home:binge-wall:v${HOME_MOMENTS_VERSION}:${DATE}`,
    );
  });

  it('carries only what a picture draws: its art, logo, colour and genres', async () => {
    series(1, TONIGHT);
    pool(1);

    const { body } = await read();

    expect(body.walls[0]?.picks).toEqual([
      {
        covers: { kind: 'season', season: 1 },
        episodes: 3,
        minutes: 180,
        own: null,
        series: {
          backdropColor: '#1a2b3c',
          backdropImage: expect.stringContaining('/b1.jpg'),
          genres: [{ id: 18, name: 'Drama', slug: 'drama' }],
          id: 1,
          posterImage: '',
          slug: 'show-1',
          title: 'Show 1',
          titleTreatmentAspectRatio: 2.5,
          titleTreatmentImage: expect.stringContaining('/logo1.png'),
        },
      },
    ]);
  });

  it('has a tall picture’s poster only without words, and those series first', async () => {
    const posters = (id: number, ...languages: ReadonlyArray<string | null>) =>
      series(id, TONIGHT, {
        images: {
          posters: languages.map((language) => ({
            file_path: `/${language ?? 'textless'}${id}.jpg`,
            iso_639_1: language,
          })),
        },
      });
    posters(1, 'en');
    posters(2, 'en', null);
    pool(1, 2);

    const { body } = await read();

    expect(
      body.walls[0]?.picks.map((pick) => [
        pick.series.id,
        pick.series.posterImage,
      ]),
    ).toEqual([
      [2, expect.stringContaining('/textless2.jpg')],
      [1, ''],
    ]);
  });

  it("draws an admin's pick at once, on a day already built", async () => {
    series(1, TONIGHT);
    pool(1);
    await read();
    db.seed('PreferredImages', [
      {
        backdropColor: '#102030',
        backdropImagePath: '/picked.jpg',
        pk: preferredImagesPk(1),
        titleTreatment: 'text',
      },
    ]);

    const picked = (await read()).body.walls[0]?.picks[0]?.series;
    expect(picked?.backdropColor).toBe('#102030');
    expect(picked?.backdropImage).toContain('/picked.jpg');
    expect(picked).not.toHaveProperty('titleTreatmentImage');
  });

  it("times a series by its episodes' own runtimes, not its long finale's", async () => {
    fakeShow({
      extra: { backdrop_path: '/b1.jpg' },
      id: 1,
      seasons: [
        { airDate: '2010-01-01', episodes: 4, runtimes: [40, 40, 40, 94] },
      ],
    });
    pool(1);

    expect((await read()).body.walls[0]?.picks[0]?.minutes).toBe(214);
  });

  it('asks for well-rated stories only, never news or talk', async () => {
    series(1, TONIGHT);
    pool(1);
    await read();

    const discover = requestedUrls().find((url) =>
      url.pathname.endsWith('/discover/tv'),
    );
    expect(discover?.searchParams.get('without_genres')).toContain('10763');
    expect(discover?.searchParams.get('without_genres')).toContain('10767');
    expect(
      Number(discover?.searchParams.get('vote_average.gte')),
    ).toBeGreaterThanOrEqual(7);
  });

  it('leaves out a series without a backdrop', async () => {
    series(1, TONIGHT);
    series(2, TONIGHT, { backdrop_path: null });
    pool(1, 2);

    expect(wallsOf((await read()).body)).toEqual({ tonight: [1] });
  });

  it('turns over with the day', async () => {
    const ids = Array.from({ length: 30 }, (_, index) => index + 1);
    for (const id of ids) series(id, TONIGHT);
    pool(...ids);

    const today = wallsOf((await read()).body);
    const tomorrow = wallsOf((await read('2026-11-13')).body);

    expect(today.tonight).toHaveLength(10);
    expect(tomorrow.tonight).not.toEqual(today.tonight);
  });

  it('is a 404 the CDN keeps when nothing fits', async () => {
    pool();
    const response = await request(`/home/binge-wall?date=${DATE}`);
    expect(response.status).toBe(404);
    expect(response.headers.get('cache-control')).toContain('s-maxage');
  });

  it('keeps a day short of a series TMDB failed on for an hour', async () => {
    series(1, TONIGHT);
    pool(1, 2);
    onTmdb('/tv/2', { status_message: 'boom' }, { status: 500 });

    const { cacheControl } = await read();
    expect(cacheControl).toBe('public, max-age=300, s-maxage=3600');
  });

  it('refuses a day far from today', async () => {
    expect((await request('/home/binge-wall?date=2026-12-24')).status).toBe(
      400,
    );
  });
});

describe('GET /me/home/binge-wall', () => {
  const listItem = (list: string, id: number, createdAt: number) => ({
    createdAt,
    gsi1pk: `LIST#${USER_ID}#${list}`,
    gsi1sk: `show ${id}`,
    gsi2pk: `LIST#${USER_ID}#${list}`,
    gsi2sk: createdAt,
    id,
    pk: `USER#${USER_ID}`,
    posterPath: `/p${id}.jpg`,
    sk: `LIST#${list}#ITEM#${id}`,
    slug: `show-${id}`,
    title: `Show ${id}`,
  });
  const watched = (seriesId: number, episodes: number) =>
    db.seed(
      'Watched',
      Array.from({ length: episodes }, (_, index) => {
        const episode = String(index + 1).padStart(2, '0');
        return {
          episodeNumber: index + 1,
          gsi1pk: `USER#${USER_ID}#SERIES#${seriesId}`,
          gsi1sk: `S01#E${episode}`,
          pk: `USER#${USER_ID}`,
          seasonNumber: 1,
          seriesId,
          sk: `SERIES#${seriesId}#S01#E${episode}`,
          userId: USER_ID,
          watchedAt: Date.parse('2026-11-10T20:00:00Z') + index * 1000,
        };
      }),
    );

  const read = async () => {
    const response = await request(`/me/home/binge-wall?date=${DATE}`, {
      as: USER_ID,
    });
    return {
      body: await readAnswer(response, BingeWallsSchema),
      cacheControl: response.headers.get('cache-control'),
    };
  };

  it('needs a signed-in member', async () => {
    expect((await request('/me/home/binge-wall')).status).toBe(401);
  });

  it('is the rest of a season they are in, then what they saved', async () => {
    seedUser();
    series(1, WEEKEND);
    series(2, TONIGHT);
    series(3, WEEKEND);
    db.seed('Lists', [
      listItem('IN_PROGRESS', 1, 300),
      listItem('WATCHLIST', 2, 200),
      listItem('WATCHLIST', 3, 100),
    ]);
    watched(1, 5);

    const { body, cacheControl } = await read();

    expect(
      body.walls.map(({ key, picks }) => [
        key,
        picks.map(({ covers, own, series }) => [series.id, own, covers.kind]),
      ]),
    ).toEqual([
      [
        'tonight',
        [
          [1, 'watching', 'rest'],
          [2, 'watchlist', 'season'],
        ],
      ],
      ['weekend', [[3, 'watchlist', 'season']]],
    ]);
    expect(cacheControl).toBe('private, max-age=86400');
  });

  it('has nothing for a member without either', async () => {
    seedUser();
    expect((await read()).body).toEqual({ date: DATE, walls: [] });
  });

  it('leaves out a series they stopped', async () => {
    seedUser();
    series(1, WEEKEND);
    series(2, TONIGHT);
    db.seed('Lists', [
      listItem('IN_PROGRESS', 1, 300),
      listItem('WATCHLIST', 2, 200),
    ]);
    watched(1, 5);
    db.seed(
      'Lists',
      [1, 2].map((seriesId) => ({
        paused: 'stop',
        pausedAt: 1,
        pk: `USER#${USER_ID}`,
        seriesId,
        sk: `PREF#SERIES#${seriesId}`,
      })),
    );

    expect((await read()).body.walls).toEqual([]);
  });

  it('reads a long watchlist nobody has read yet a part at a time', async () => {
    seedUser();
    const ids = Array.from({ length: 60 }, (_, index) => index + 1);
    for (const id of ids) series(id, id % 2 ? TONIGHT : WEEKEND);
    db.seed(
      'Lists',
      ids.map((id) => listItem('WATCHLIST', id, id)),
    );

    const { body } = await read();
    const asked = new Set(
      requestedUrls().flatMap(
        ({ pathname }) => pathname.match(/\/tv\/(\d+)/)?.[1] ?? [],
      ),
    );

    expect(body.walls.map(({ key }) => key)).toEqual(['tonight', 'weekend']);
    expect(asked.size).toBeLessThanOrEqual(20);
  });

  it('reads a picture once for every member', async () => {
    seedUser();
    series(2, TONIGHT);
    db.seed('Lists', [listItem('WATCHLIST', 2, 200)]);
    await read();
    resetRequests();
    await read();
    expect(requestedUrls()).toEqual([]);
  });
});
