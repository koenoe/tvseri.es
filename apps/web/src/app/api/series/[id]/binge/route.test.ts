import { beforeEach, describe, expect, it, vi } from 'vitest';

import { UNAVAILABLE } from '@/lib/cache/unavailable';

const { loadAiringBinge } = vi.hoisted(() => ({ loadAiringBinge: vi.fn() }));
vi.mock('@/lib/series/loaders', () => ({
  loadAiringBinge,
}));

const { GET } = await import('./route');

const get = (id: string) =>
  GET(new Request(`https://www.tvseri.es/api/series/${id}/binge`), {
    params: Promise.resolve({ id }),
  });

beforeEach(() => {
  loadAiringBinge.mockReset();
});

describe('GET /api/series/:id/binge', () => {
  it('answers the binge day, public and CDN-cached', async () => {
    const binge = { count: 10, date: '2026-12-18', season: 4 };
    loadAiringBinge.mockResolvedValue(binge);
    const res = await get('153312');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toContain('s-maxage');
    expect(await res.json()).toEqual(binge);
  });

  it('is null only briefly while the API is away', async () => {
    loadAiringBinge.mockResolvedValue(UNAVAILABLE);
    const res = await get('153312');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe(
      'public, s-maxage=30, stale-while-revalidate=86400',
    );
    expect(await res.json()).toBeNull();
  });

  it('404s an id that names nothing, 502s a read that threw', async () => {
    expect((await get('abc')).status).toBe(404);
    expect(loadAiringBinge).not.toHaveBeenCalled();
    loadAiringBinge.mockRejectedValue(new Error('down'));
    expect((await get('1')).status).toBe(502);
  });
});
