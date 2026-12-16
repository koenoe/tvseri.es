import { describe, expect, it, vi } from 'vitest';

const bundle = vi.hoisted(() => ({
  'watch/providers': {
    results: {
      GB: {
        flatrate: [
          {
            display_priority: 1,
            logo_path: '/n.jpg',
            provider_id: 8,
            provider_name: 'Netflix',
          },
          {
            display_priority: 2,
            logo_path: '/a.jpg',
            provider_id: 350,
            provider_name: 'Apple TV',
          },
          {
            display_priority: 0,
            logo_path: '/s.jpg',
            provider_id: 29,
            provider_name: 'Sky Go',
          },
          {
            display_priority: 3,
            logo_path: '/b.jpg',
            provider_id: 38,
            provider_name: 'BBC iPlayer',
          },
        ],
      },
    },
  },
}));
vi.mock('@/lib/tmdb/seriesBundle', () => ({
  readSeriesBundle: vi.fn(async () => bundle),
}));

import { fetchTvSeriesWatchProviders } from './watchProviders';

describe('fetchTvSeriesWatchProviders', () => {
  it('puts our order first, keyed by the service whatever TMDB calls it', async () => {
    const providers = await fetchTvSeriesWatchProviders(1, 'GB');
    expect(providers.map((provider) => provider.name)).toEqual([
      'BBC iPlayer',
      'Apple TV',
      'Netflix',
      'Sky Go',
    ]);
  });
});
