import { HOME_BUILDS_VERSION } from '@tvseri.es/constants';
import { PremieresSchema } from '@tvseri.es/schemas';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readAnswer } from './answer';
import { freshHoursLeft } from './cacheRows';
import { db } from './db';
import { onTmdb, requestedUrls } from './fakeHttp';
import { request } from './request';

const episode = (season: number, number: number, airDate: string) => ({
  air_date: airDate,
  episode_number: number,
  id: season * 100 + number,
  name: `E${number}`,
  season_number: season,
});

const show = (id: number, extra: Record<string, unknown> = {}) => ({
  backdrop_path: `/b${id}.jpg`,
  first_air_date: '2020-01-01',
  id,
  name: `Show ${id}`,
  popularity: 50,
  poster_path: `/p${id}.jpg`,
  vote_count: 100,
  ...extra,
});

const season = (n: number, count: number) => ({
  air_date: '2026-01-01',
  episode_count: count,
  id: n,
  name: `Season ${n}`,
  season_number: n,
});

const onAir = (ids: ReadonlyArray<number>) => {
  onTmdb(
    '/discover/tv',
    { results: ids.map((id) => show(id)) },
    { query: { 'air_date.gte': '2026-11-04' } },
  );
  onTmdb(
    '/discover/tv',
    { results: [] },
    { query: { 'first_air_date.gte': '2026-11-04' } },
  );
};

const fetchPremieres = async () => {
  const response = await request('/premieres');
  return {
    body: await readAnswer(response, PremieresSchema),
    cacheControl: response.headers.get('cache-control'),
  };
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-12T10:00:00Z'));

  // Window: 2026-11-12 .. 2027-01-11
  onTmdb(
    '/discover/tv',
    {
      results: [
        show(1, {
          first_air_date: '2026-11-12',
          popularity: 400,
        }),
        show(9, { first_air_date: '2026-12-20', popularity: 20 }),
      ],
    },
    { query: { 'first_air_date.gte': '2026-11-12' } },
  );
  onTmdb(
    '/discover/tv',
    { results: [show(2), show(3), show(4), show(5), show(6)] },
    { query: { 'air_date.gte': '2026-11-12' } },
  );
  for (let page = 2; page <= 8; page += 1) {
    onTmdb(
      '/discover/tv',
      { results: [] },
      { query: { 'air_date.gte': '2026-11-12', page: String(page) } },
    );
  }
  // What aired in the last eight days
  onAir([]);

  // 2: season 4 premiere in 5 days, a popular returning show
  onTmdb('/tv/2', {
    ...show(2, { vote_count: 9000 }),
    networks: [{ id: 49, logo_path: '/hbo.png', name: 'HBO' }],
    next_episode_to_air: episode(4, 1, '2026-11-17'),
    seasons: [season(4, 8)],
  });
  // 3: mid-season episode, not a premiere
  onTmdb('/tv/3', {
    ...show(3),
    next_episode_to_air: episode(1, 5, '2026-11-14'),
    seasons: [season(1, 8)],
  });
  // 4: season finale in 9 days
  onTmdb('/tv/4', {
    ...show(4),
    next_episode_to_air: episode(1, 8, '2026-11-21'),
    seasons: [season(1, 8)],
  });
  // 5: season 2 premiere beyond the window
  onTmdb('/tv/5', {
    ...show(5),
    next_episode_to_air: episode(2, 1, '2027-03-01'),
    seasons: [season(2, 8)],
  });
  // 6: a special (season 0) in 3 days: not a premiere, though it opens season 0
  onTmdb('/tv/6', {
    ...show(6),
    next_episode_to_air: episode(0, 1, '2026-11-15'),
    seasons: [season(0, 4), season(1, 8)],
  });
  // 1: new series today
  onTmdb('/tv/1', {
    ...show(1, { first_air_date: '2026-11-12', popularity: 400 }),
    seasons: [season(1, 3)],
  });
  onTmdb('/tv/9', {
    ...show(9, { first_air_date: '2026-12-20', popularity: 20 }),
    seasons: [season(1, 2)],
  });
});

describe('GET /premieres', () => {
  it('lists new series and season premieres in date order, never a finale, a special or a mid-season episode', async () => {
    const { body, cacheControl } = await fetchPremieres();

    expect(
      body.items.map((i) => [i.series.id, i.kind, i.date, i.daysAway]),
    ).toEqual([
      [1, 'new-series', '2026-11-12', 0],
      [2, 'season-premiere', '2026-11-17', 5],
      [9, 'new-series', '2026-12-20', 38],
    ]);
    expect(body.items[1]?.seasonNumber).toBe(4);
    expect(body.items[1]?.series.network?.name).toBe('HBO');
    // Kept until midnight UTC at most (14 hours from 10:00): the URL means today
    expect(cacheControl).toContain('s-maxage=50400');
  });

  it('reads a premiere by the real numbers where TMDB numbers on across seasons', async () => {
    // Naruto Shippuden-like: S1 = E1…E8, S2 = E9…E16, S3 = E17…E24
    onTmdb('/tv/3', {
      ...show(3),
      last_episode_to_air: episode(2, 16, '2026-06-01'),
      next_episode_to_air: episode(3, 17, '2026-11-14'),
      seasons: [season(1, 8), season(2, 8), season(3, 8)],
    });
    onTmdb('/tv/4', {
      ...show(4),
      last_episode_to_air: episode(2, 15, '2026-11-07'),
      next_episode_to_air: episode(2, 16, '2026-11-21'),
      seasons: [season(1, 8), season(2, 8)],
    });

    const { body } = await fetchPremieres();
    expect(
      body.items
        .filter((i) => i.series.id === 3 || i.series.id === 4)
        .map((i) => [i.series.id, i.kind]),
    ).toEqual([[3, 'season-premiere']]);
  });

  it('keeps a premiere weeks away when many shows end their season sooner', async () => {
    const finales = Array.from({ length: 25 }, (_, i) => 100 + i);
    onTmdb(
      '/discover/tv',
      { results: [...finales.map((id) => show(id)), show(2)] },
      { query: { 'air_date.gte': '2026-11-12' } },
    );
    for (const id of finales) {
      onTmdb(`/tv/${id}`, {
        ...show(id),
        next_episode_to_air: episode(1, 8, '2026-11-13'),
        seasons: [season(1, 8)],
      });
    }
    onTmdb('/tv/2', {
      ...show(2, { vote_count: 9000 }),
      next_episode_to_air: episode(4, 1, '2026-12-28'),
      seasons: [season(4, 8)],
    });

    const { body } = await fetchPremieres();
    expect(body.items.map((i) => [i.series.id, i.kind])).toEqual([
      [1, 'new-series'],
      [9, 'new-series'],
      [2, 'season-premiere'],
    ]);
  });

  it('looks past the shows on air, however popular, for the ones coming back', async () => {
    const midSeason = Array.from({ length: 120 }, (_, i) => 300 + i);
    onAir(midSeason);
    onTmdb(
      '/discover/tv',
      { results: [...midSeason.map((id) => show(id)), show(2)] },
      { query: { 'air_date.gte': '2026-11-12' } },
    );

    const { body } = await fetchPremieres();
    expect(body.items.map((i) => i.series.id)).toEqual([1, 2, 9]);
    expect(
      requestedUrls().some((url) => url.pathname.endsWith('/tv/300')),
    ).toBe(false);
  });

  it('counts a series that has no votes yet, and leaves out one nobody looks at', async () => {
    onTmdb(
      '/discover/tv',
      {
        results: [
          show(1, {
            first_air_date: '2026-11-12',
            popularity: 400,
            vote_count: 0,
          }),
          show(9, { first_air_date: '2026-12-20', popularity: 3 }),
        ],
      },
      { query: { 'first_air_date.gte': '2026-11-12', 'vote_count.gte': '0' } },
    );

    const { body } = await fetchPremieres();
    expect(body.items.map((i) => i.series.id)).toEqual([1, 2]);
  });

  it('leaves out a premiere without a poster, and leads with one that has a backdrop', async () => {
    onTmdb(
      '/discover/tv',
      { results: [show(2, { poster_path: null })] },
      { query: { 'air_date.gte': '2026-11-12' } },
    );
    onTmdb(
      '/discover/tv',
      {
        results: [
          show(1, {
            backdrop_path: null,
            first_air_date: '2026-11-12',
            popularity: 400,
          }),
          show(9, { first_air_date: '2026-12-20', popularity: 200 }),
        ],
      },
      { query: { 'first_air_date.gte': '2026-11-12' } },
    );

    const { body } = await fetchPremieres();

    expect(body.items.map((i) => [i.series.id, i.lead])).toEqual([
      [1, undefined],
      [9, true],
    ]);
  });

  it('looks up the best-known shows first, so one with a quiet week is found behind a hundred nobody knows', async () => {
    const unknown = Array.from({ length: 120 }, (_, i) => 500 + i);
    onTmdb(
      '/discover/tv',
      { results: unknown.map((id) => show(id, { popularity: 60 })) },
      { query: { 'air_date.gte': '2026-11-12' } },
    );
    // Discover's popular pages leave it out; its most voted have it
    onTmdb(
      '/discover/tv',
      { results: [show(2, { popularity: 20, vote_count: 1900 })] },
      { query: { 'air_date.gte': '2026-11-12', sort_by: 'vote_count.desc' } },
    );
    for (const id of unknown) {
      onTmdb(`/tv/${id}`, {
        ...show(id),
        next_episode_to_air: episode(1, 5, '2026-11-14'),
        seasons: [season(1, 8)],
      });
    }

    const { body } = await fetchPremieres();
    expect(body.items.map((i) => i.series.id)).toEqual([1, 2, 9]);
    const lookups = requestedUrls().filter((url) =>
      /\/tv\/\d+$/.test(url.pathname),
    );
    // A hundred for the seasons, and the details of the three it draws
    expect(lookups.length).toBeLessThanOrEqual(103);
  });

  it('spends no look-up on a show the row could never keep', async () => {
    onTmdb(
      '/discover/tv',
      {
        results: [
          show(2, { vote_count: 9000 }),
          show(3, { vote_count: 99 }),
          show(4, { popularity: 9 }),
          show(5, { poster_path: null }),
        ],
      },
      { query: { 'air_date.gte': '2026-11-12' } },
    );

    const { body } = await fetchPremieres();
    expect(body.items.map((i) => i.series.id)).toEqual([1, 2, 9]);
    expect(
      requestedUrls().some((url) => /\/tv\/[345]$/.test(url.pathname)),
    ).toBe(false);
  });

  it('keeps the best known of the window, not its first days', async () => {
    const soon = Array.from({ length: 25 }, (_, i) =>
      show(200 + i, { first_air_date: '2026-11-13', popularity: 10 + i }),
    );
    onTmdb(
      '/discover/tv',
      {
        results: [
          ...soon,
          show(9, { first_air_date: '2027-01-10', popularity: 90 }),
        ],
      },
      { query: { 'first_air_date.gte': '2026-11-12' } },
    );

    const { body } = await fetchPremieres();
    expect(body.items).toHaveLength(20);
    expect(body.items.at(-1)?.series.id).toBe(9);
    expect(body.items.some((i) => i.series.id === 200)).toBe(false);
  });

  it('asks for stories only: no news, no talk shows', async () => {
    await fetchPremieres();
    const discovers = requestedUrls().filter((url) =>
      url.pathname.endsWith('/discover/tv'),
    );
    expect(discovers).toHaveLength(18);
    for (const url of discovers) {
      expect(url.searchParams.get('without_genres')?.split(',')).toEqual(
        expect.arrayContaining(['10763', '10767']),
      );
    }
  });

  it('names the service of a new series too, and still lists it when its details can’t be read', async () => {
    onTmdb('/tv/9', {
      ...show(9, { first_air_date: '2026-12-20', popularity: 20 }),
      networks: [{ id: 213, logo_path: '/netflix.png', name: 'Netflix' }],
      seasons: [season(1, 2)],
    });
    onTmdb('/tv/1', { status_message: 'boom' }, { status: 500 });

    const { body, cacheControl } = await fetchPremieres();
    expect(
      body.items.map((i) => [i.series.id, i.series.network?.name]),
    ).toEqual([
      [1, undefined],
      [2, 'HBO'],
      [9, 'Netflix'],
    ]);
    expect(cacheControl).toBe('public, max-age=300, s-maxage=3600');
  });

  it('is computed once a day and cached as premieres:v<version>:<date>', async () => {
    await fetchPremieres();

    expect(db.dump('Cache').map((item) => item.pk)).toContain(
      `CACHE#premieres:v${HOME_BUILDS_VERSION}:2026-11-12`,
    );

    onTmdb(
      '/discover/tv',
      { results: [] },
      { query: { 'first_air_date.gte': '2026-11-12' } },
    );
    onTmdb(
      '/discover/tv',
      { results: [] },
      { query: { 'air_date.gte': '2026-11-12' } },
    );
    expect((await fetchPremieres()).body.items).toHaveLength(3);
  });

  it('serves a partial list when a details lookup fails, and keeps it for an hour', async () => {
    onTmdb('/tv/2', { status_message: 'boom' }, { status: 500 });

    const response = await request('/premieres');
    const body = await readAnswer(response, PremieresSchema);

    expect(response.status).toBe(200);
    expect(body.items.map((i) => i.series.id)).toEqual([1, 9]);
    expect(response.headers.get('cache-control')).toBe(
      'public, max-age=300, s-maxage=3600',
    );
    expect(
      Math.round(freshHoursLeft(`premieres:v${HOME_BUILDS_VERSION}`)),
    ).toBe(1);
  });

  it('reads the artwork of the lead alone: its logo, sized', async () => {
    for (const id of [1, 2, 9]) {
      onTmdb(`/tv/${id}/images`, {
        backdrops: [{ file_path: `/clean${id}.jpg`, iso_639_1: null }],
        logos: [
          { aspect_ratio: 2.5, file_path: `/logo${id}.png`, iso_639_1: 'en' },
        ],
        posters: [],
      });
    }

    const { body } = await fetchPremieres();

    const [lead, ...small] = body.items;
    expect(lead?.lead).toBe(true);
    expect(lead?.series.backdropImage).toContain('/clean1.jpg');
    expect(lead?.series.titleTreatmentImage).toContain('/logo1.png');
    expect(lead?.series.titleTreatmentAspectRatio).toBe(2.5);
    expect(small.every((i) => !i.series.titleTreatmentImage)).toBe(true);
    expect(
      requestedUrls().filter((url) => url.pathname.endsWith('/images')),
    ).toHaveLength(1);
  });
});
