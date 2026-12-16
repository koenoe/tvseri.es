import type { SetupStatus, WatchProvider } from '@tvseri.es/schemas';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { loadRegionProviders, loadTrendingShows, loadTopRatedShows } =
  vi.hoisted(() => ({
    loadRegionProviders: vi.fn(),
    loadTopRatedShows: vi.fn(),
    loadTrendingShows: vi.fn(),
  }));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/series/trending', () => ({ loadTrendingShows }));
vi.mock('@/lib/series/topRated', () => ({ loadTopRatedShows }));
vi.mock('@/lib/watchProviders/regionProviders', () => ({
  loadRegionProviders,
}));

const { loadSetupPosters, resolveSetupAnswer } = await import('./setupPreview');

const NINA = { handle: 'nina', picked: [], region: 'GB' } as const;

const baseStatus = (
  parts: Partial<SetupStatus['parts']> = {},
  hidden = false,
): SetupStatus => {
  const full = {
    history: false,
    services: false,
    username: false,
    watched: false,
    watching: false,
    ...parts,
  };
  return {
    doneCount: Object.values(full).filter(Boolean).length,
    hidden,
    parts: full,
    welcomeSeen: true,
  };
};

beforeEach(() => {
  loadRegionProviders.mockReset();
  loadTrendingShows.mockReset();
  loadTopRatedShows.mockReset();
});

const provider = (id: number, name: string): WatchProvider => ({
  id,
  logo: `https://image.tmdb.org/t/p/w92/${id}.jpg`,
  logoPath: `/${id}.jpg`,
  name,
});

/** The United Kingdom's list in TMDB's order, a store among them */
const GB = [
  provider(8, 'Netflix'),
  provider(2, 'Apple TV Store'),
  provider(38, 'BBC iPlayer'),
  provider(350, 'Apple TV'),
  provider(9, 'Amazon Prime Video'),
  provider(337, 'Disney Plus'),
  provider(41, 'ITVX'),
  provider(103, 'Channel 4'),
  provider(39, 'NOW'),
];

const tile = (
  id: number,
  name: string,
  picked = false,
  connection: string | null = null,
) => ({
  connection,
  id,
  logo: `https://image.tmdb.org/t/p/w92/${id}.jpg`,
  name,
  picked,
});

describe('loadSetupPosters', () => {
  it('returns empty without fetching for non-poster steps', async () => {
    expect(await loadSetupPosters('services')).toEqual([]);
    expect(await loadSetupPosters('username')).toEqual([]);
    expect(await loadSetupPosters('history')).toEqual([]);
    expect(loadTrendingShows).not.toHaveBeenCalled();
    expect(loadTopRatedShows).not.toHaveBeenCalled();
  });

  it('returns up to three non-null posters from trending for watching', async () => {
    loadTrendingShows.mockResolvedValue([
      { posterImage: null },
      { posterImage: 'https://image.tmdb.org/t/p/w342/1.jpg' },
      { posterImage: 'https://image.tmdb.org/t/p/w342/2.jpg' },
      { posterImage: 'https://image.tmdb.org/t/p/w342/3.jpg' },
      { posterImage: 'https://image.tmdb.org/t/p/w342/4.jpg' },
    ]);
    expect(await loadSetupPosters('watching')).toEqual([
      'https://image.tmdb.org/t/p/w342/1.jpg',
      'https://image.tmdb.org/t/p/w342/2.jpg',
      'https://image.tmdb.org/t/p/w342/3.jpg',
    ]);
  });

  it('returns empty quietly on unavailable or rejected upstream', async () => {
    loadTopRatedShows.mockRejectedValueOnce(new Error('boom'));
    expect(await loadSetupPosters('watched')).toEqual([]);

    loadTrendingShows.mockResolvedValueOnce({ unavailable: true });
    expect(await loadSetupPosters('watching')).toEqual([]);
  });
});

describe('resolveSetupAnswer', () => {
  it('returns null when status is null or hidden', async () => {
    expect(await resolveSetupAnswer(null, NINA)).toBeNull();
    expect(await resolveSetupAnswer(baseStatus({}, true), NINA)).toBeNull();
  });

  it('builds the AppSetup answer with posters for the next open step', async () => {
    loadTrendingShows.mockResolvedValue([
      { posterImage: 'https://image.tmdb.org/t/p/w342/a.jpg' },
    ]);
    const answer = await resolveSetupAnswer(
      baseStatus({ services: true }),
      NINA,
    );
    expect(answer?.next).toBe('watching');
    expect(answer?.handle).toBe('nina');
    expect(answer?.posters).toEqual(['https://image.tmdb.org/t/p/w342/a.jpg']);
    // the stage draws posters there: no services, and no region read
    expect(answer?.preview.services).toEqual([]);
    expect(loadRegionProviders).not.toHaveBeenCalled();
  });
});

describe('resolveSetupAnswer: the services the card’s art shows', () => {
  it('shows the region’s most popular six, in the picker’s order (stores left out) and by its names, none ticked', async () => {
    loadRegionProviders.mockResolvedValue(GB);
    const answer = await resolveSetupAnswer(baseStatus(), NINA);
    expect(loadRegionProviders).toHaveBeenCalledWith('GB');
    expect(answer?.preview.services).toEqual([
      tile(8, 'Netflix', false, 'netflix'),
      tile(38, 'BBC iPlayer', false, 'bbc'),
      tile(350, 'Apple TV+', false, 'appletv'),
      tile(9, 'Prime Video', false, 'prime'),
      tile(337, 'Disney+', false, 'disney'),
      tile(41, 'ITVX'),
    ]);
  });

  it('shows the member’s own services, ticked, with the name and logo TMDB lists now', async () => {
    loadRegionProviders.mockResolvedValue(GB);
    const answer = await resolveSetupAnswer(baseStatus(), {
      ...NINA,
      // saved before Apple's rename, with no logo stored
      picked: [
        { id: 350, logo: '', logoPath: '', name: 'Apple TV+' },
        provider(41, 'ITVX'),
      ],
    });
    expect(answer?.preview.services).toEqual([
      tile(350, 'Apple TV+', true, 'appletv'),
      tile(41, 'ITVX', true),
    ]);
  });

  it('draws the art without services when the region’s list can’t be read', async () => {
    loadRegionProviders.mockRejectedValue(new Error('down'));
    const answer = await resolveSetupAnswer(baseStatus(), NINA);
    expect(answer?.next).toBe('services');
    expect(answer?.preview.services).toEqual([]);
  });

  it('shows the history step’s first two services that sync, in the connect order, then Plex, without a read', async () => {
    const answer = await resolveSetupAnswer(
      baseStatus({
        services: true,
        username: true,
        watched: true,
        watching: true,
      }),
      NINA,
    );
    expect(answer?.next).toBe('history');
    expect(loadRegionProviders).not.toHaveBeenCalled();
    expect(answer?.preview.services).toEqual([
      {
        connection: 'netflix',
        id: 8,
        logo: 'https://image.tmdb.org/t/p/w92/pbpMk2JmcoNnQwx5JGpXngfoWtp.jpg',
        name: 'Netflix',
        picked: false,
      },
      {
        connection: 'prime',
        id: 9,
        logo: 'https://image.tmdb.org/t/p/w92/pvske1MyAoymrs5bguRfVqYiM9a.jpg',
        name: 'Prime Video',
        picked: false,
      },
      {
        connection: null,
        id: 0,
        logo: 'https://image.tmdb.org/t/p/w92/vLZKlXUNDcZR7ilvfY9Wr9k80FZ.jpg',
        name: 'Plex',
        picked: false,
      },
    ]);
  });

  it('puts the member’s own services first on the history step, ticked, and never one that syncs only by hand', async () => {
    const answer = await resolveSetupAnswer(
      baseStatus({
        services: true,
        username: true,
        watched: true,
        watching: true,
      }),
      {
        ...NINA,
        picked: [
          provider(337, 'Disney Plus'),
          provider(41, 'ITVX'),
          provider(38, 'BBC iPlayer'),
        ],
      },
    );
    expect(
      answer?.preview.services.map(({ name, picked }) => [name, picked]),
    ).toEqual([
      ['BBC iPlayer', true],
      ['Netflix', false],
      ['Plex', false],
    ]);
  });
});
