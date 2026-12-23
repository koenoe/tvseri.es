import { HOME_BUILDS_VERSION } from '@tvseri.es/constants';
import { StillsOfTheDaySchema } from '@tvseri.es/schemas';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readAnswer } from './answer';
import { db } from './db';
import { onTmdb, setUpstreamConditions } from './fakeHttp';
import { request } from './request';

const day = (date: string) => {
  vi.setSystemTime(new Date(`${date}T10:00:00Z`));
  db.reset();
};

const show = (id: number, extra: Record<string, unknown> = {}) => ({
  backdrop_path: `/b${id}.jpg`,
  first_air_date: '2008-01-20',
  id,
  last_air_date: '2013-09-29',
  name: `Show ${id}`,
  poster_path: `/p${id}.jpg`,
  status: 'Ended',
  vote_count: 9000,
  ...extra,
});

const details = (id: number) => ({
  ...show(id),
  last_episode_to_air: {
    air_date: '2013-09-29',
    episode_number: 8,
    id: 1,
    name: 'Last',
    runtime: 60,
    season_number: 2,
  },
  number_of_episodes: 16,
  seasons: [
    { episode_count: 8, id: 1, name: 'Season 1', season_number: 1 },
    { episode_count: 8, id: 2, name: 'Season 2', season_number: 2 },
  ],
});

const stillImages = {
  stills: [
    {
      aspect_ratio: 1.778,
      file_path: '/still.jpg',
      height: 1080,
      vote_average: 6,
      vote_count: 3,
      width: 1920,
    },
  ],
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });

  const pool = [1, 2, 3, 4, 5].map((id) => show(id));
  onTmdb('/discover/tv', { results: pool });
  for (const id of [1, 2, 3, 4, 5]) {
    onTmdb(`/tv/${id}`, details(id));
    onTmdb(`/tv/${id}/season/2`, {
      air_date: '2013-01-01',
      episodes: Array.from({ length: 8 }, (_, i) => ({
        air_date: '2013-01-01',
        episode_number: i + 1,
        id: i,
        name: `Ep ${i + 1}`,
        season_number: 2,
      })),
      id: 2,
      name: 'Season 2',
      poster_path: '/season-poster.jpg',
      season_number: 2,
    });
    for (let e = 1; e <= 8; e++) {
      onTmdb(`/tv/${id}/season/2/episode/${e}/images`, stillImages);
    }
  }
});

const stills = async (date: string) => {
  day(date);
  const response = await request(`/home/stills?date=${date}`);
  return {
    body: await readAnswer(response, StillsOfTheDaySchema),
    cacheControl: response.headers.get('cache-control'),
    status: response.status,
  };
};

const DAY = '2026-11-12';

describe('GET /home/stills', () => {
  it('rejects a bad date and one far from today', async () => {
    day(DAY);

    expect((await request('/home/stills?date=nope')).status).toBe(400);
    expect((await request('/home/stills?date=2026-11-20')).status).toBe(400);
    expect((await request('/home/stills')).status).toBe(400);
  });

  it('is a season with its stills every day, then a spare of another series', async () => {
    for (const date of [DAY, '2026-11-13', '2026-11-14']) {
      const { body } = await stills(date);

      expect(body.date).toBe(date);
      expect(body.picks).toHaveLength(2);
      expect(new Set(body.picks.map((pick) => pick.series.id)).size).toBe(2);
      for (const pick of body.picks) {
        expect(pick.season).toMatchObject({
          numberOfEpisodes: 8,
          seasonNumber: 2,
        });
        // every qualifying episode of the 8-episode season (6 to 12)
        expect(pick.stills).toHaveLength(8);
      }
    }
  });

  it('answers 404 when no season has enough stills', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    for (const id of [1, 2, 3, 4, 5]) {
      for (let e = 1; e <= 8; e++) {
        onTmdb(`/tv/${id}/season/2/episode/${e}/images`, { stills: [] });
      }
    }
    day(DAY);

    expect((await request(`/home/stills?date=${DAY}`)).status).toBe(404);
  });

  it('is cached per day and medium at the CDN', async () => {
    const { cacheControl } = await stills(DAY);

    expect(cacheControl).toContain('s-maxage=604800');
    expect(db.dump('Cache').map((item) => item.pk)).toContain(
      `CACHE#home:stills:v${HOME_BUILDS_VERSION}:${DAY}`,
    );
  });

  it('leaves out an episode whose image lookup fails, and keeps that for an hour', async () => {
    for (const id of [1, 2, 3, 4, 5]) {
      onTmdb(`/tv/${id}/season/2/episode/3/images`, { x: 1 }, { status: 500 });
    }

    const { body, cacheControl, status } = await stills(DAY);

    expect(status).toBe(200);
    expect(cacheControl).toBe('public, max-age=300, s-maxage=3600');
    expect(body.picks[0]?.stills).toHaveLength(7);
  });
});

describe('the stills right after midnight while TMDB is down', () => {
  it('serves yesterday’s, kept at the CDN for 30 seconds, instead of nothing', async () => {
    expect((await stills(DAY)).status).toBe(200);
    setUpstreamConditions({ outage: { retryAfter: 60, status: 429 } });

    // Ten minutes past midnight (`day()` would empty the table)
    vi.setSystemTime(new Date('2026-11-13T00:10:00Z'));
    const response = await request('/home/stills?date=2026-11-13');

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe(
      'public, max-age=0, s-maxage=30',
    );
    expect((await readAnswer(response, StillsOfTheDaySchema)).date).toBe(DAY);
  });
});
