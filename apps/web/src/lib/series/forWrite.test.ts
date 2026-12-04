import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/api/client';
import { acrossCacheBoundary } from '@/lib/cache/testing/cacheBoundary';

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
// the real cached loader, seen as Next serves it from its cache entry: the
// first call fills the entry, later ones get the entry
const { entries } = vi.hoisted(() => ({
  entries: new Map<string, Promise<unknown>>(),
}));
vi.mock('./loaders', async (importOriginal) => {
  const loaders = await importOriginal<typeof import('./loaders')>();
  const fillSeries = acrossCacheBoundary(loaders.loadSeries);
  const fillSeason = acrossCacheBoundary(loaders.loadSeason);
  const cached = (key: string, fill: () => Promise<unknown>) => {
    const entry = entries.get(key) ?? fill();
    entries.set(key, entry);
    return entry;
  };
  return {
    ...loaders,
    loadSeason: (id: number, season: number) =>
      cached(`season:${id}:${season}`, () => fillSeason(id, season)),
    loadSeries: (id: number) => cached(`series:${id}`, () => fillSeries(id)),
  };
});

const { loadSeasonForWrite, loadSeriesForWrite } = await import('./forWrite');

const SERIES = { id: 7, title: 'Show' };

beforeEach(() => {
  vi.clearAllMocks();
  entries.clear();
});

/** An earlier visit filled the entry with this answer */
const warm = async (answer: () => Promise<unknown>) => {
  apiFetch.mockImplementationOnce(answer);
  const { loadSeries } = await import('./loaders');
  await loadSeries(7);
  apiFetch.mockClear();
};

describe('loadSeriesForWrite', () => {
  it('reads the cached show and nothing else when the cache holds it', async () => {
    apiFetch.mockResolvedValue(SERIES);
    await expect(loadSeriesForWrite(7)).resolves.toEqual(SERIES);
    expect(apiFetch).toHaveBeenCalledTimes(1);
  });

  it('does not trust a cached outage: one read without the cache, and the write goes on', async () => {
    // an earlier fill failed (kept for the `unavailable` life); the API is back
    await warm(() => Promise.reject(new ApiError(503)));
    apiFetch.mockResolvedValueOnce(SERIES);
    await expect(loadSeriesForWrite(7)).resolves.toEqual(SERIES);
    expect(apiFetch).toHaveBeenCalledTimes(1);
    expect(apiFetch).toHaveBeenLastCalledWith('/series/:id', {
      notFound: 'null',
      params: { id: 7 },
      query: { include_images: true },
    });
  });

  it('fails the write when the API is still down', async () => {
    await warm(() => Promise.reject(new ApiError(503)));
    apiFetch.mockRejectedValue(new ApiError(0, 'ApiTimeout'));
    await expect(loadSeriesForWrite(7)).rejects.toMatchObject({
      code: 'ApiTimeout',
      status: 0,
    });
    expect(apiFetch).toHaveBeenCalledTimes(1);
  });

  it('asks once and fails fast when the cache was empty and this very read failed', async () => {
    apiFetch.mockRejectedValue(new ApiError(429));
    await expect(loadSeriesForWrite(7)).rejects.toMatchObject({
      status: 503,
    });
    expect(apiFetch).toHaveBeenCalledTimes(1);
  });

  it('passes a show the API does not know as null', async () => {
    apiFetch.mockResolvedValue(null);
    await expect(loadSeriesForWrite(7)).resolves.toBeNull();
  });
});

const SEASON = { episodes: [], seasonNumber: 2 };

describe('loadSeasonForWrite', () => {
  it('reads the cached season (the show page trims the same entry), and nothing else', async () => {
    apiFetch.mockResolvedValue(SEASON);
    const { loadSeason } = await import('./loaders');
    await loadSeason(7, 2);
    apiFetch.mockClear();
    await expect(loadSeasonForWrite(7, 2)).resolves.toEqual(SEASON);
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it('does not trust a cached outage: one read without the cache', async () => {
    apiFetch.mockRejectedValueOnce(new ApiError(503));
    const { loadSeason } = await import('./loaders');
    await loadSeason(7, 2);
    apiFetch.mockClear();
    apiFetch.mockResolvedValueOnce(SEASON);
    await expect(loadSeasonForWrite(7, 2)).resolves.toEqual(SEASON);
    expect(apiFetch).toHaveBeenCalledExactlyOnceWith(
      '/series/:id/season/:season',
      { notFound: 'null', params: { id: 7, season: 2 } },
    );
  });

  it('asks once and fails fast when this very read failed', async () => {
    apiFetch.mockRejectedValue(new ApiError(429));
    await expect(loadSeasonForWrite(7, 2)).rejects.toMatchObject({
      status: 503,
    });
    expect(apiFetch).toHaveBeenCalledTimes(1);
  });

  it('passes a season the API does not know as null', async () => {
    apiFetch.mockResolvedValue(null);
    await expect(loadSeasonForWrite(7, 2)).resolves.toBeNull();
  });
});
