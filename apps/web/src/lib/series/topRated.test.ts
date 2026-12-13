import { cacheLife, cacheTag } from 'next/cache';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/api/client';

import { loadTopRatedShows } from './topRated';

const apiFetch = vi.hoisted(() => vi.fn());

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/client')>()),
  apiFetch,
}));

beforeEach(() => {
  vi.mocked(cacheLife).mockClear();
  vi.mocked(cacheTag).mockClear();
});

describe('loadTopRatedShows', () => {
  it('reads the top-rated collection, tagged home, kept for the API’s life', async () => {
    apiFetch.mockResolvedValue([{ id: 1396 }]);
    await expect(loadTopRatedShows()).resolves.toEqual([{ id: 1396 }]);
    expect(apiFetch).toHaveBeenCalledWith('/collection/top-rated');
    expect(cacheTag).toHaveBeenCalledWith('home');
    expect(cacheLife).toHaveBeenLastCalledWith('short');
  });

  it('keeps an outage only for the outage life', async () => {
    apiFetch.mockImplementation(async () => {
      throw new ApiError(503, 'Service temporarily unavailable');
    });
    await expect(loadTopRatedShows()).resolves.toEqual({ unavailable: true });
    expect(cacheLife).toHaveBeenLastCalledWith('unavailable');
    expect(cacheLife).not.toHaveBeenCalledWith('short');
  });
});
