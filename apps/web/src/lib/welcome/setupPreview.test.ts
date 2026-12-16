import type { SetupStatus } from '@tvseri.es/schemas';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { loadTrendingShows, loadTopRatedShows } = vi.hoisted(() => ({
  loadTopRatedShows: vi.fn(),
  loadTrendingShows: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/series/trending', () => ({ loadTrendingShows }));
vi.mock('@/lib/series/topRated', () => ({ loadTopRatedShows }));

const { loadSetupPosters, resolveSetupAnswer } = await import('./setupPreview');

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
  loadTrendingShows.mockReset();
  loadTopRatedShows.mockReset();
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
    expect(await resolveSetupAnswer(null, 'nina')).toBeNull();
    expect(await resolveSetupAnswer(baseStatus({}, true), 'nina')).toBeNull();
  });

  it('builds the AppSetup answer with posters for the next open step', async () => {
    loadTrendingShows.mockResolvedValue([
      { posterImage: 'https://image.tmdb.org/t/p/w342/a.jpg' },
    ]);
    const answer = await resolveSetupAnswer(
      baseStatus({ services: true }),
      'nina',
    );
    expect(answer?.next).toBe('watching');
    expect(answer?.handle).toBe('nina');
    expect(answer?.posters).toEqual(['https://image.tmdb.org/t/p/w342/a.jpg']);
  });
});
