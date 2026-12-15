import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getViewer, welcomeViewer, loadWelcomeTop } = vi.hoisted(() => ({
  getViewer: vi.fn(),
  loadWelcomeTop: vi.fn(),
  welcomeViewer: vi.fn(),
}));
vi.mock('@/auth/viewer', () => ({ getViewer }));
vi.mock('../_lib/welcomeViewer', () => ({ welcomeViewer }));
vi.mock('@/lib/welcome/suggestions', () => ({ loadWelcomeTop }));

const { GET } = await import('./route');

const VIEWER = { accessToken: 'token-a', id: 'a', role: 'user' };
const MEMBER = {
  accessToken: 'token-a',
  providers: [
    { id: 8, logo: '/netflix.png', logoPath: '/netflix.png', name: 'Netflix' },
  ],
  region: 'NL',
};

const call = () =>
  GET(new NextRequest('https://www.tvseri.es/api/me/welcome/top'), undefined);

beforeEach(() => {
  getViewer.mockReset().mockResolvedValue(VIEWER);
  welcomeViewer.mockReset().mockResolvedValue(MEMBER);
  loadWelcomeTop.mockReset().mockResolvedValue({
    backdrop: 'https://image.tmdb.org/t/p/w1280/top.jpg',
    backdropColor: '#122026',
    label: 'Today’s top series',
    seriesId: 136315,
    title: 'The Bear',
  });
});

describe('GET /api/me/welcome/top', () => {
  it('returns 401 signed out without loading top', async () => {
    getViewer.mockResolvedValue(null);
    const res = await call();
    expect(res.status).toBe(401);
    expect(loadWelcomeTop).not.toHaveBeenCalled();
  });

  it('returns today’s top series privately for the member’s services and region', async () => {
    const res = await call();
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(loadWelcomeTop).toHaveBeenCalledWith(MEMBER.providers, 'NL');
    expect(await res.json()).toEqual(
      expect.objectContaining({ seriesId: 136315, title: 'The Bear' }),
    );
  });

  it('forwards Response from welcomeViewer', async () => {
    welcomeViewer.mockResolvedValue(new Response(null, { status: 502 }));
    const res = await call();
    expect(res.status).toBe(502);
    expect(loadWelcomeTop).not.toHaveBeenCalled();
  });
});
