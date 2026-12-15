import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CACHE_HEADERS } from '../../../cacheHeaders';

const { loadShow, loadRating, loadRatingAndWhere, servicesIn, welcomeCardOf } =
  vi.hoisted(() => ({
    loadRating: vi.fn(),
    loadRatingAndWhere: vi.fn(),
    loadShow: vi.fn(),
    servicesIn: vi.fn(),
    welcomeCardOf: vi.fn(),
  }));
vi.mock('@/lib/series/pageLoaders', () => ({
  loadRating,
  loadRatingAndWhere,
  loadShow,
}));
vi.mock('@/lib/welcome/suggestions', () => ({ servicesIn }));
vi.mock('@/lib/welcome/card', () => ({ welcomeCardOf }));

const { GET } = await import('./route');

const NETFLIX = { id: 8, name: 'Netflix' };

const call = (id: string, query = 'region=GB&services=8') =>
  GET(
    new NextRequest(`https://www.tvseri.es/api/welcome/series/${id}?${query}`),
    { params: Promise.resolve({ id }) },
  );

beforeEach(() => {
  loadShow.mockReset().mockResolvedValue({
    series: { id: 136315, title: 'The Bear' },
    status: 'ok',
  });
  loadRating.mockReset().mockResolvedValue({ value: 8.6, votes: '200K' });
  loadRatingAndWhere
    .mockReset()
    .mockResolvedValue({ rating: '15', where: null });
  servicesIn.mockReset().mockResolvedValue([NETFLIX]);
  welcomeCardOf.mockReset().mockReturnValue({ id: 136315, title: 'The Bear' });
});

describe('GET /api/welcome/series/:id', () => {
  it('answers the card for the scope in the URL, kept by the CDN', async () => {
    const res = await call('136315', 'region=gb&services=8');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe(CACHE_HEADERS.short);
    expect(servicesIn).toHaveBeenCalledWith('GB', [8]);
    expect(loadRatingAndWhere).toHaveBeenCalledWith(136315, 'GB', [NETFLIX]);
    expect(welcomeCardOf).toHaveBeenCalledWith(
      { id: 136315, title: 'The Bear' },
      { ageRating: '15', rating: { value: 8.6, votes: '200K' }, where: null },
    );
  });

  it.each(['0', '-1', 'abc', '123456789'])('is a 404 for id %s', async (id) => {
    expect((await call(id)).status).toBe(404);
    expect(loadShow).not.toHaveBeenCalled();
  });

  it('refuses a scope it can’t read', async () => {
    expect((await call('136315', 'services=8')).status).toBe(400);
    expect((await call('136315', 'region=GB&services=x')).status).toBe(400);
  });

  it('is a 502 when the series can’t be read, a kept 404 when there is none', async () => {
    loadShow.mockResolvedValueOnce({ unavailable: true });
    expect((await call('136315')).status).toBe(502);
    loadShow.mockResolvedValueOnce({ status: 'not-found' });
    const gone = await call('136315');
    expect(gone.status).toBe(404);
    expect(gone.headers.get('cache-control')).toBe(CACHE_HEADERS.short);
  });

  it('still answers when the rating or where-to-watch fails, for the outage life', async () => {
    loadRating.mockResolvedValue({ unavailable: true });
    servicesIn.mockRejectedValue(new Error('timeout'));
    const res = await call('136315');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe(CACHE_HEADERS.unavailable);
    expect(welcomeCardOf).toHaveBeenCalledWith(
      { id: 136315, title: 'The Bear' },
      { ageRating: null, rating: null, where: null },
    );
  });
});
