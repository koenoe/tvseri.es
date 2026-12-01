import { cacheLife } from 'next/cache';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/api/client';

import { UNAVAILABLE } from '../../_discover/data/testing/loaders';

const apiFetch = vi.fn();

vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/client')>()),
  apiFetch: (...args: unknown[]) => apiFetch(...args),
}));

beforeEach(() => {
  apiFetch.mockReset();
  vi.mocked(cacheLife).mockClear();
});
const {
  getDecadeHubTiles,
  getDurationHubTiles,
  getNetworkHubTiles,
  getThemeHubTiles,
  getWhereHubTiles,
} = await import('./loaders');
const { getAllTimeFavourites } = await import('./rows');

describe('hub data when the API fails', () => {
  it('gives Duration and All-time favourites Unavailable', async () => {
    apiFetch.mockRejectedValue(new ApiError(503));
    await expect(getDurationHubTiles()).resolves.toEqual(UNAVAILABLE);
    await expect(getAllTimeFavourites()).resolves.toEqual(UNAVAILABLE);
  });

  it('keeps every other section: their art is stored, only counts are read', async () => {
    apiFetch.mockRejectedValue(new ApiError(503));
    const [decade, where, network, theme] = await Promise.all([
      getDecadeHubTiles(),
      getWhereHubTiles(),
      getNetworkHubTiles(),
      getThemeHubTiles(),
    ]);
    for (const tiles of [
      decade,
      where.country,
      where.language,
      network,
      theme,
    ]) {
      expect(tiles).toHaveLength(5);
    }
    expect(where.country[0]).toMatchObject({
      line: '',
      look: { image: expect.stringContaining('image.tmdb.org') },
    });
    // Before 1990 without its count
    expect(decade[4]).toMatchObject({ href: '/decade', line: '' });
    const paths = apiFetch.mock.calls.map(([path]) => path);
    expect(paths).not.toContain('/series/:id');
    // without the network's logo its tile keeps the name
    expect(network.map((tile) => tile.wordmark)).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
  });

  it('gives a network tile its logo as the wordmark, read with the tiles', async () => {
    apiFetch.mockImplementation(
      (path: string, options?: Readonly<{ params?: { id?: number } }>) =>
        path === '/network/:id'
          ? Promise.resolve({
              id: options?.params?.id,
              // HBO (49) has a logo; the others none
              logo:
                options?.params?.id === 49
                  ? 'https://image.tmdb.org/t/p/w500/hbo.png'
                  : null,
              name: 'Network',
              originCountry: null,
            })
          : Promise.reject(new ApiError(503)),
    );
    // the logo's file can't be read: a typical wordmark's ratio
    const fetchLogo = vi
      .spyOn(globalThis, 'fetch')
      .mockRejectedValue(new Error('offline'));
    const network = await getNetworkHubTiles();
    fetchLogo.mockRestore();
    expect(network.map((tile) => [tile.name, tile.wordmark])).toEqual([
      ['Apple TV', undefined],
      [
        'HBO',
        {
          ratio: 4,
          silhouette: true,
          src: 'https://image.tmdb.org/t/p/w500/hbo.png',
        },
      ],
      ['Netflix', undefined],
      ['BBC One', undefined],
      ['All networks', undefined],
    ]);
  });

  it('names the countries’ “All” page by how many the /country index lists, and keeps it plain without the list', async () => {
    apiFetch.mockImplementation((path: string) => {
      if (path === '/discover/countries') {
        return Promise.resolve([
          { code: 'GB', englishName: 'United Kingdom', name: 'United Kingdom' },
          { code: 'DE', englishName: 'Germany', name: 'Deutschland' },
        ]);
      }
      if (path === '/discover/landing/:type/counts') {
        return Promise.resolve({ counts: { de: 2980, gb: 7240 } });
      }
      return Promise.reject(new ApiError(503));
    });
    const { country } = await getWhereHubTiles();
    expect(country.at(-1)).toMatchObject({
      href: '/country',
      name: 'All 2 countries',
    });

    apiFetch.mockReset();
    apiFetch.mockRejectedValue(new ApiError(503));
    const failed = await getWhereHubTiles();
    expect(failed.country.at(-1)).toMatchObject({ name: 'All countries' });
  });

  it('counts Before 1990 as the decades before it, added up', async () => {
    apiFetch.mockImplementation((path: string) =>
      path === '/discover/landing/:type/counts'
        ? Promise.resolve({
            counts: {
              '1940s': 10,
              '1950s': 20,
              '1960s': 300,
              '1970s': 1000,
              '1980s': 1000,
            },
          })
        : Promise.reject(new ApiError(503)),
    );
    const decade = await getDecadeHubTiles();
    expect(decade[4]).toMatchObject({
      line: '2,330 series',
      name: 'Before 1990',
    });
  });

  it('ranks the owner’s list for All-time favourites from one cached read', async () => {
    const listed = (id: number) => ({
      firstAirDate: '2008-01-20',
      id,
      posterImage: id === 2 ? '' : `p${id}.jpg`,
      slug: `show-${id}`,
      title: `Show ${id}`,
    });
    apiFetch.mockImplementation((path: string) =>
      path === '/collection/top-rated'
        ? Promise.resolve([1, 2, 3, 4].map(listed))
        : Promise.reject(new ApiError(503)),
    );
    await expect(getAllTimeFavourites()).resolves.toMatchObject([
      { id: 1, rank: 1 },
      { id: 3, rank: 2 },
      { id: 4, rank: 3 },
    ]);
    expect(apiFetch.mock.calls.map(([path]) => path)).toEqual([
      '/collection/top-rated',
    ]);
  });
});
