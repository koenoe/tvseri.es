import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  getViewer,
  welcomeViewer,
  loadShow,
  loadRating,
  loadRatingAndWhere,
  welcomeCardOf,
} = vi.hoisted(() => ({
  getViewer: vi.fn(),
  loadRating: vi.fn(),
  loadRatingAndWhere: vi.fn(),
  loadShow: vi.fn(),
  welcomeCardOf: vi.fn(),
  welcomeViewer: vi.fn(),
}));
vi.mock('@/auth/viewer', () => ({ getViewer }));
vi.mock('../../_lib/welcomeViewer', () => ({ welcomeViewer }));
vi.mock('@/lib/series/pageLoaders', () => ({
  loadRating,
  loadRatingAndWhere,
  loadShow,
}));
vi.mock('@/lib/welcome/card', () => ({ welcomeCardOf }));

const { GET } = await import('./route');

const VIEWER = { accessToken: 'token-a', id: 'a', role: 'user' };
const MEMBER = { accessToken: 'token-a', providers: [], region: 'NL' };

const call = (id: string) =>
  GET(new NextRequest(`https://www.tvseri.es/api/me/welcome/series/${id}`), {
    params: Promise.resolve({ id }),
  });

beforeEach(() => {
  getViewer.mockReset().mockResolvedValue(VIEWER);
  welcomeViewer.mockReset().mockResolvedValue(MEMBER);
  loadShow.mockReset().mockResolvedValue({
    series: { id: 136315, title: 'The Bear' },
    status: 'ok',
  });
  loadRating.mockReset().mockResolvedValue({ value: 8.6, votes: '200K' });
  loadRatingAndWhere.mockReset().mockResolvedValue({
    rating: '16',
    where: null,
  });
  welcomeCardOf.mockReset().mockReturnValue({
    seriesId: 136315,
    title: 'The Bear',
  });
});

describe('GET /api/me/welcome/series/:id', () => {
  it('returns 401 signed out without loading the series', async () => {
    getViewer.mockResolvedValue(null);
    const res = await call('136315');
    expect(res.status).toBe(401);
    expect(loadShow).not.toHaveBeenCalled();
  });

  it.each(['0', '-1', 'abc', '123456789'])(
    'returns 404 for invalid id %s',
    async (id) => {
      const res = await call(id);
      expect(res.status).toBe(404);
      expect(loadShow).not.toHaveBeenCalled();
    },
  );

  it('returns 503 when show loader is unavailable and 404 when not found', async () => {
    loadShow.mockResolvedValueOnce({ unavailable: true });
    expect((await call('136315')).status).toBe(503);

    loadShow.mockResolvedValueOnce({ status: 'not-found' });
    expect((await call('136315')).status).toBe(404);
  });

  it('returns the card even when rating or where-to-watch fails', async () => {
    loadRating.mockResolvedValue({ unavailable: true });
    loadRatingAndWhere.mockRejectedValue(new Error('timeout'));
    const res = await call('136315');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(await res.json()).toEqual({ seriesId: 136315, title: 'The Bear' });
    expect(welcomeCardOf).toHaveBeenCalledWith(
      { id: 136315, title: 'The Bear' },
      { ageRating: null, rating: null, where: null },
    );
  });
});
