import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/detectDominantColorFromImage', () => ({
  detectDominantColorsFromImages: vi.fn(async () => new Map<string, string>()),
}));

import { aggregateProviders } from './aggregations';

const item = (
  seriesId: number,
  title: string,
  watchProviderName: string | null,
) => ({
  seriesId,
  title,
  watchProviderLogoPath: null,
  watchProviderName,
});

describe('aggregateProviders', () => {
  it('counts series per provider and names its top three by episodes', async () => {
    const stats = await aggregateProviders([
      item(1, 'Billions', 'Plex'),
      item(1, 'Billions', 'Plex'),
      item(1, 'Billions', 'Plex'),
      item(2, 'Barry', 'Plex'),
      item(2, 'Barry', 'Plex'),
      item(3, 'The Pitt', 'Plex'),
      item(4, 'Andor', 'Plex'),
      item(5, 'Adolescence', 'Netflix'),
      item(6, 'No provider', null),
    ]);

    expect(stats.map(({ count, name }) => ({ count, name }))).toEqual([
      { count: 4, name: 'Plex' },
      { count: 1, name: 'Netflix' },
    ]);
    expect(stats[0]?.series).toEqual([
      { id: 1, title: 'Billions' },
      { id: 2, title: 'Barry' },
      { id: 3, title: 'The Pitt' },
    ]);
    expect(stats[1]?.series).toEqual([{ id: 5, title: 'Adolescence' }]);
  });

  it('marks a provider synced when any of its plays came through a sync or Plex', async () => {
    const stats = await aggregateProviders([
      { ...item(1, 'Dark', 'Netflix'), source: 'here' },
      { ...item(2, 'Ozark', 'Netflix'), source: 'netflix-sync' },
      { ...item(3, 'Fleabag', 'Prime Video'), source: 'here' },
      // Before `source` was stored: the sync tag, or Plex by name
      {
        ...item(4, 'The Bear', 'Disney Plus'),
        importId: 'disney-sync:6f1c2b9e-1d5a-4c8e-9b7a-0c3d2e1f4a5b',
      },
      item(5, 'Barry', 'Plex'),
      {
        ...item(6, 'Andor', 'Apple TV+'),
        importId: '6f1c2b9e-1d5a-4c8e-9b7a-0c3d2e1f4a5b',
      },
    ]);

    expect(
      Object.fromEntries(stats.map(({ name, synced }) => [name, synced])),
    ).toEqual({
      'Apple TV+': false,
      'Disney Plus': true,
      Netflix: true,
      Plex: true,
      'Prime Video': false,
    });
  });

  it('carries the provider id its plays were stored with, so a store tells from a service', async () => {
    const stats = await aggregateProviders([
      // Stored before the id: the name alone
      item(1, 'Severance', 'Apple TV'),
      { ...item(2, 'Slow Horses', 'Apple TV'), watchProviderId: 350 },
      { ...item(3, 'Dune', 'Apple TV Store'), watchProviderId: 2 },
      item(4, 'Dark', 'Netflix'),
    ]);

    expect(Object.fromEntries(stats.map(({ id, name }) => [name, id]))).toEqual(
      { 'Apple TV': 350, 'Apple TV Store': 2, Netflix: undefined },
    );
    expect(stats.find((row) => row.name === 'Netflix')).not.toHaveProperty(
      'id',
    );
  });
});
