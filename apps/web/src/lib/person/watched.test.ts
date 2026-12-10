import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/api/client';

const { apiFetch, loadShowsView } = vi.hoisted(() => ({
  apiFetch: vi.fn(),
  loadShowsView: vi.fn(),
}));

vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/client')>()),
  apiFetch,
}));
vi.mock('@/lib/person/loaders', () => ({ loadShowsView }));

const { loadPersonWatched, readPersonWatched } = await import('./watched');

const VIEWER = { accessToken: 't' };

const watched = {
  episodes: 74,
  items: [
    {
      episodeCount: 62,
      episodesWatched: 62,
      seriesId: 1396,
      state: 'watched' as const,
    },
  ],
  shows: 3,
  totalShows: 70,
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('loadPersonWatched', () => {
  it("reads the viewer's marks with their token", async () => {
    apiFetch.mockResolvedValue(watched);
    loadShowsView.mockResolvedValue({ total: 67 });
    await loadPersonWatched(VIEWER, 17419, 'male');
    expect(apiFetch).toHaveBeenCalledWith('/me/person/:id/watched', {
      accessToken: 't',
      notFound: 'null',
      params: { id: 17419 },
    });
  });

  it("counts his series as the Shows list does, read beside the viewer's marks", async () => {
    let answer: (value: typeof watched) => void = () => undefined;
    apiFetch.mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    loadShowsView.mockResolvedValue({ total: 67 });
    const read = loadPersonWatched(VIEWER, 17419, 'male');
    await vi.waitFor(() => expect(apiFetch).toHaveBeenCalled());
    expect(loadShowsView).toHaveBeenCalledWith(17419, 'male');
    answer(watched);
    expect(await read).toEqual({ ...watched, totalShows: 67 });
  });

  it("keeps the API's count when the Shows list is unavailable or fails", async () => {
    apiFetch.mockResolvedValue(watched);
    loadShowsView.mockResolvedValue({ unavailable: true });
    expect(await loadPersonWatched(VIEWER, 17419, 'male')).toEqual(watched);
    loadShowsView.mockRejectedValue(new Error('down'));
    expect(await loadPersonWatched(VIEWER, 17419, 'male')).toEqual(watched);
  });

  it('is nothing for an unknown person or while the API is down', async () => {
    loadShowsView.mockResolvedValue({ total: 67 });
    apiFetch.mockResolvedValue(null);
    expect(await loadPersonWatched(VIEWER, 1, 'male')).toBeNull();
    apiFetch.mockRejectedValue(new ApiError(503));
    expect(await loadPersonWatched(VIEWER, 1, 'male')).toBeNull();
  });
});

describe('readPersonWatched', () => {
  it('throws a failed read rather than answer nothing', async () => {
    loadShowsView.mockResolvedValue({ total: 67 });
    apiFetch.mockRejectedValue(new ApiError(503));
    await expect(readPersonWatched(VIEWER, 1, 'male')).rejects.toThrow();
  });
});
