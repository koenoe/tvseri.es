import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getViewer, welcomeViewer, loadWelcomeSuggestions } = vi.hoisted(() => ({
  getViewer: vi.fn(),
  loadWelcomeSuggestions: vi.fn(),
  welcomeViewer: vi.fn(),
}));
vi.mock('@/auth/viewer', () => ({ getViewer }));
vi.mock('../_lib/welcomeViewer', () => ({ welcomeViewer }));
vi.mock('@/lib/welcome/suggestions', () => ({ loadWelcomeSuggestions }));

const { GET } = await import('./route');

const VIEWER = { accessToken: 'token-a', id: 'a', role: 'user' };
const MEMBER = { accessToken: 'token-a', providers: [], region: 'NL' };

const call = (query: string) =>
  GET(
    new NextRequest(
      `https://www.tvseri.es/api/me/welcome/suggestions${query ? `?${query}` : ''}`,
    ),
    undefined,
  );

beforeEach(() => {
  getViewer.mockReset().mockResolvedValue(VIEWER);
  welcomeViewer.mockReset().mockResolvedValue(MEMBER);
  loadWelcomeSuggestions
    .mockReset()
    .mockResolvedValue({ items: [], nextPage: null, top: null });
});

describe('GET /api/me/welcome/suggestions', () => {
  it('returns 401 signed out without querying suggestions', async () => {
    getViewer.mockResolvedValue(null);
    const res = await call('list=watching');
    expect(res.status).toBe(401);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(loadWelcomeSuggestions).not.toHaveBeenCalled();
  });

  it('returns 400 for invalid query parameters', async () => {
    expect((await call('')).status).toBe(400);
    expect((await call('list=unknown')).status).toBe(400);
    expect((await call('list=watching&page=0')).status).toBe(400);
    expect((await call('q=')).status).toBe(400);
    expect(loadWelcomeSuggestions).not.toHaveBeenCalled();
  });

  it('forwards list and page to loadWelcomeSuggestions', async () => {
    const res = await call('list=watching&page=2');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(loadWelcomeSuggestions).toHaveBeenCalledWith(MEMBER, {
      list: 'watching',
      page: 2,
    });
  });

  it('forwards search query and optional step to loadWelcomeSuggestions', async () => {
    const res = await call('q=the%20bear&step=watching');
    expect(res.status).toBe(200);
    expect(loadWelcomeSuggestions).toHaveBeenCalledWith(MEMBER, {
      q: 'the bear',
      step: 'watching',
    });
  });

  it('returns the Response from welcomeViewer when profile lookup fails', async () => {
    welcomeViewer.mockResolvedValue(new Response(null, { status: 401 }));
    const res = await call('list=watching');
    expect(res.status).toBe(401);
    expect(loadWelcomeSuggestions).not.toHaveBeenCalled();
  });
});
