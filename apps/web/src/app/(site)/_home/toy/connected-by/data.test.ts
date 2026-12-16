import type { ConnectedPath, LibraryIds, TvSeries } from '@tvseri.es/schemas';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { apiFetch } = vi.hoisted(() => ({ apiFetch: vi.fn() }));

vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock('@/lib/api/client', () => ({
  apiFetch,
  isUpstreamFailure: () => true,
}));

const { getOwnPaths } = await import('@/lib/home/connectedByData');

const DAY = '2026-11-17';
const SHARED_START = 1;
const OWN_START = 2;

const show = (id: number) =>
  ({ id, slug: `show-${id}`, title: `Show ${id}` }) as TvSeries;

const person = { characters: [], id: 9, image: '', name: 'P', slug: 'p' };

/** A two-step path from `start` through show 50 to `end` */
const path = (start: number, end: number): ConnectedPath => ({
  nodes: [
    { series: show(start), type: 'show' },
    { person, type: 'person' },
    { series: show(50), type: 'show' },
    { person, type: 'person' },
    { series: show(end), type: 'show' },
  ],
  steps: 2,
});

const LIBRARY: LibraryIds = {
  favorites: [],
  inProgress: [],
  watched: [OWN_START],
  watchlist: [],
};

beforeEach(() => {
  vi.clearAllMocks();
  apiFetch.mockImplementation(
    async (_path: string, options: { query: { from: number } }) => ({
      date: DAY,
      paths: [path(options.query.from, 200), path(options.query.from, 201)],
    }),
  );
});

describe('getOwnPaths', () => {
  it('reads every path from the viewer’s own start', async () => {
    await expect(getOwnPaths(LIBRARY, DAY, SHARED_START)).resolves.toEqual([
      path(OWN_START, 200),
      path(OWN_START, 201),
    ]);
    expect(apiFetch).toHaveBeenCalledWith('/home/connected', {
      notFound: 'null',
      query: {
        date: expect.any(String),
        from: OWN_START,
        v: expect.any(Number),
      },
    });
  });

  it('reads nothing when the viewer has no start, or theirs is the day’s own', async () => {
    const empty = { ...LIBRARY, watched: [] };
    await expect(getOwnPaths(empty, DAY, SHARED_START)).resolves.toEqual([]);
    await expect(getOwnPaths(LIBRARY, DAY, OWN_START)).resolves.toEqual([]);
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it('has none when the read fails, so the day’s paths are planned', async () => {
    apiFetch.mockRejectedValue(new Error('connected 503'));
    await expect(getOwnPaths(LIBRARY, DAY, SHARED_START)).resolves.toEqual([]);
  });
});
