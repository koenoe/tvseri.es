import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getStatsClock, getStatsUser, getViewer, renderCardImage } = vi.hoisted(
  () => ({
    getStatsClock: vi.fn(),
    getStatsUser: vi.fn(),
    getViewer: vi.fn(),
    renderCardImage: vi.fn(),
  }),
);

vi.mock('@/auth/viewer', () => ({ getViewer }));
vi.mock('@/lib/stats/clock', () => ({ getStatsClock }));
vi.mock('@/lib/stats/loaders', () => ({
  getStatsUser,
  isUnavailable: (v: unknown) => v === 'unavailable',
}));
vi.mock('../_card/renderCard', () => ({ renderCardImage }));

import { GET } from './route';

const req = (query = '') =>
  new NextRequest(`http://localhost/u/lena/stats/2025/card${query}`);
const params = (username = 'lena', year = '2025') => ({
  params: Promise.resolve({ username, year }),
});

describe('GET /u/[username]/stats/[year]/card', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getStatsUser.mockResolvedValue({
      createdAt: '2024-01-01T00:00:00Z',
      id: 'user-lena',
      username: 'lena',
    });
    getStatsClock.mockResolvedValue({ shareCard: true, state: 'finished' });
    renderCardImage.mockResolvedValue({
      degraded: false,
      image: new Uint8Array([1, 2, 3]),
    });
  });

  it('rejects signed-out requests with 401 without rendering', async () => {
    getViewer.mockResolvedValue(null);
    const res = await GET(req(), params());
    expect(res.status).toBe(401);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(renderCardImage).not.toHaveBeenCalled();
  });

  it('rejects requests for another user’s card with 403 without rendering', async () => {
    getViewer.mockResolvedValue({
      accessToken: 'tok',
      id: 'user-other',
      role: 'user',
    });
    const res = await GET(req(), params());
    expect(res.status).toBe(403);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(renderCardImage).not.toHaveBeenCalled();
  });

  it('renders and returns a private JPEG for the profile owner', async () => {
    getViewer.mockResolvedValue({
      accessToken: 'tok',
      id: 'user-lena',
      role: 'user',
    });
    const res = await GET(req('?format=story&theme=colour'), params());
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('image/jpeg');
    expect(res.headers.get('cache-control')).toMatch(/^private, max-age=\d+$/);
    expect(renderCardImage).toHaveBeenCalledWith(
      'lena',
      2025,
      'story',
      'colour',
    );
  });
});
