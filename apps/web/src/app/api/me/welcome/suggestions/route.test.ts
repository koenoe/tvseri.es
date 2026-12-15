import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getViewer, welcomeViewer, loadWelcomeSuggestions, readWelcomeStates } =
  vi.hoisted(() => ({
    getViewer: vi.fn(),
    loadWelcomeSuggestions: vi.fn(),
    readWelcomeStates: vi.fn(),
    welcomeViewer: vi.fn(),
  }));
vi.mock('@/auth/viewer', () => ({ getViewer }));
vi.mock('../_lib/welcomeViewer', () => ({ welcomeViewer }));
vi.mock('@/lib/welcome/suggestions', () => ({ loadWelcomeSuggestions }));
vi.mock('@/lib/welcome/states', () => ({ readWelcomeStates }));

const { GET } = await import('./route');

const VIEWER = { accessToken: 'token-a', id: 'a', role: 'user' };
const MEMBER = {
  accessToken: 'token-a',
  providers: [{ id: 337 }, { id: 8 }],
  region: 'NL',
};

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
  loadWelcomeSuggestions.mockReset().mockResolvedValue({
    answer: { items: [], nextPage: null, top: null },
    degraded: false,
  });
  readWelcomeStates.mockReset().mockResolvedValue({ states: [] });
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

  it('asks the public grid for the member’s region and services', async () => {
    const res = await call('list=watching&page=2');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(loadWelcomeSuggestions).toHaveBeenCalledWith({
      list: 'watching',
      page: 2,
      region: 'NL',
      services: [8, 337],
    });
  });

  it('asks a search by its words and the region', async () => {
    const res = await call('q=The%20Bear&step=watching');
    expect(res.status).toBe(200);
    expect(loadWelcomeSuggestions).toHaveBeenCalledWith({
      q: 'the bear',
      region: 'NL',
    });
  });

  it('layers the member’s state on each tile', async () => {
    const tile = { seriesId: 1399, state: null, title: 'x' };
    const watching = { kind: 'watching', label: 'Watching' };
    loadWelcomeSuggestions.mockResolvedValue({
      answer: { items: [tile], nextPage: null, top: null },
      degraded: false,
    });
    readWelcomeStates.mockResolvedValue({
      states: [{ seriesId: 1399, state: watching }],
    });
    const body = await (await call('list=watching')).json();
    expect(readWelcomeStates).toHaveBeenCalledWith('token-a', [1399]);
    expect(body.items).toEqual([{ ...tile, state: watching }]);
  });

  it('returns the Response from welcomeViewer when profile lookup fails', async () => {
    welcomeViewer.mockResolvedValue(new Response(null, { status: 401 }));
    const res = await call('list=watching');
    expect(res.status).toBe(401);
    expect(loadWelcomeSuggestions).not.toHaveBeenCalled();
  });
});
