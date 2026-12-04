import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/api/client';
import { isUnavailable } from '@/lib/cache/unavailable';

const { apiFetch, cacheLife, cacheTag } = vi.hoisted(() => ({
  apiFetch: vi.fn(),
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
}));

vi.mock('next/cache', () => ({ cacheLife, cacheTag }));
vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/client')>()),
  apiFetch,
}));

const {
  loadAiringBinge,
  loadSeason,
  loadSeasonEpisodes,
  loadSeries,
  loadSeriesCredits,
  loadSeriesOrNull,
} = await import('./loaders');

const series = { id: 7, title: 'Show' };

beforeEach(() => {
  vi.clearAllMocks();
});

describe('loadSeries', () => {
  it('reads the show with its images, cached short and tagged', async () => {
    apiFetch.mockResolvedValue(series);
    await expect(loadSeries(7)).resolves.toEqual(series);
    expect(apiFetch).toHaveBeenCalledWith('/series/:id', {
      notFound: 'null',
      params: { id: 7 },
      query: { include_images: true },
    });
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith('short');
    expect(cacheTag).toHaveBeenCalledWith('series:7');
  });

  it('is null for a show the API does not know', async () => {
    apiFetch.mockResolvedValue(null);
    await expect(loadSeries(7)).resolves.toBeNull();
  });

  it('answers an outage with Unavailable, cached briefly', async () => {
    apiFetch.mockRejectedValue(new ApiError(0, 'ApiTimeout'));
    expect(isUnavailable(await loadSeries(7))).toBe(true);
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith('unavailable');
  });

  it('lets a bug through (a 400)', async () => {
    apiFetch.mockRejectedValue(new ApiError(400));
    await expect(loadSeries(7)).rejects.toThrow(ApiError);
  });
});

describe('loadAiringBinge', () => {
  const binge = { count: 10, date: '2026-12-18', season: 4 };

  it('reads the API’s binge, cached short and tagged', async () => {
    apiFetch.mockResolvedValue(binge);
    await expect(loadAiringBinge(7)).resolves.toEqual(binge);
    expect(apiFetch).toHaveBeenCalledExactlyOnceWith('/series/:id/binge', {
      notFound: 'null',
      params: { id: 7 },
    });
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith('short');
    expect(cacheTag).toHaveBeenCalledWith('series:7');
  });

  it('is null without one, for an unknown show, and in an outage (kept briefly)', async () => {
    apiFetch.mockResolvedValueOnce(null);
    await expect(loadAiringBinge(7)).resolves.toBeNull();
    apiFetch.mockRejectedValueOnce(new ApiError(0, 'ApiTimeout'));
    await expect(loadAiringBinge(7)).resolves.toBeNull();
    expect(cacheLife).toHaveBeenLastCalledWith('unavailable');
  });
});

describe('loadSeriesOrNull', () => {
  it('reads an outage as no show', async () => {
    apiFetch.mockRejectedValue(new ApiError(503));
    await expect(loadSeriesOrNull(7)).resolves.toBeNull();
  });

  it('reads an invalid body as no show too, and logs it once', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    apiFetch.mockRejectedValue(new ApiError(200, 'ApiInvalidResponse'));
    await expect(loadSeriesOrNull(7)).resolves.toBeNull();
    expect(log).toHaveBeenCalledTimes(1);
  });
});

describe('loadSeriesCredits', () => {
  it('answers null for a show the API doesn’t know', async () => {
    apiFetch.mockResolvedValue(null);
    await expect(loadSeriesCredits(7)).resolves.toBeNull();
  });

  it('reads the cast and the crew, cached medium', async () => {
    const cast = [{ id: 1, name: 'Jeremy Allen White' }];
    const crew = [
      {
        department: 'Directing',
        id: 2,
        image: '',
        jobs: [{ episodes: 3, job: 'Director' }],
        name: 'Joanna Calo',
        numberOfEpisodes: 3,
        slug: 'joanna-calo',
      },
    ];
    apiFetch.mockResolvedValue({ cast, crew });
    await expect(loadSeriesCredits(7)).resolves.toEqual({ cast, crew });
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith('medium');
  });

  it('reads a crew row cached before it kept its department as its one job', async () => {
    apiFetch.mockResolvedValue({
      cast: [],
      crew: [
        {
          character: '',
          id: 2,
          image: '',
          job: 'Director',
          name: 'Joanna Calo',
          numberOfEpisodes: 3,
          slug: 'joanna-calo',
        },
      ],
    });
    await expect(loadSeriesCredits(7)).resolves.toEqual({
      cast: [],
      crew: [
        {
          department: '',
          id: 2,
          image: '',
          jobs: [{ episodes: 3, job: 'Director' }],
          name: 'Joanna Calo',
          numberOfEpisodes: 3,
          slug: 'joanna-calo',
        },
      ],
    });
  });

  it('answers an outage with Unavailable, cached briefly', async () => {
    apiFetch.mockRejectedValue(new ApiError(502));
    expect(isUnavailable(await loadSeriesCredits(7))).toBe(true);
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith('unavailable');
  });
});

const episode = {
  airDate: '2024-06-26',
  description: 'Carmy.',
  episodeNumber: 1,
  hasAired: true,
  id: 11,
  runtime: 34,
  seasonNumber: 3,
  stillImage: 'https://image.tmdb.org/t/p/w300/still.jpg',
  stillPath: '/still.jpg',
  title: 'Tomorrow',
};
const season = {
  airDate: '2024-06-26',
  description: 'Season three.',
  episodes: [episode],
  hasAired: true,
  id: 3,
  seasonNumber: 3,
  title: 'Season 3',
};

describe('loadSeason', () => {
  it('reads the whole season, cached short and tagged with its show', async () => {
    apiFetch.mockResolvedValue(season);
    await expect(loadSeason(7, 3)).resolves.toEqual(season);
    expect(apiFetch).toHaveBeenCalledExactlyOnceWith(
      '/series/:id/season/:season',
      { notFound: 'null', params: { id: 7, season: 3 } },
    );
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith('short');
    expect(cacheTag).toHaveBeenCalledWith('series:7');
  });

  it('is null for a season the API does not know', async () => {
    apiFetch.mockResolvedValue(null);
    await expect(loadSeason(7, 9)).resolves.toBeNull();
  });

  it('answers an outage with Unavailable, cached briefly', async () => {
    apiFetch.mockRejectedValue(new ApiError(0, 'ApiTimeout'));
    expect(isUnavailable(await loadSeason(7, 3))).toBe(true);
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith('unavailable');
  });
});

describe('loadSeasonEpisodes', () => {
  it('is the cached season trimmed to what the client parts read', async () => {
    apiFetch.mockResolvedValue(season);
    const { stillPath: _, ...trimmed } = episode;
    await expect(loadSeasonEpisodes(7, 3)).resolves.toEqual({
      episodes: [trimmed],
      seasonNumber: 3,
    });
  });

  it('passes an unknown season and an outage on as they are', async () => {
    apiFetch.mockResolvedValueOnce(null);
    await expect(loadSeasonEpisodes(7, 9)).resolves.toBeNull();
    apiFetch.mockRejectedValueOnce(new ApiError(503));
    expect(isUnavailable(await loadSeasonEpisodes(7, 3))).toBe(true);
  });

  // TMDB data is cached once per entity: a second cached read of the same
  // URL would store the season again under another entry
  it('is the only season read: one cached entry per season', () => {
    const source = readFileSync(
      fileURLToPath(new URL('./loaders.ts', import.meta.url)),
      'utf8',
    );
    expect(source.match(/'\/series\/:id\/season\/:season'/g)).toHaveLength(1);
  });
});
