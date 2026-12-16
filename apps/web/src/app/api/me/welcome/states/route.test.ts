import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getViewer, readWelcomeStates } = vi.hoisted(() => ({
  getViewer: vi.fn(),
  readWelcomeStates: vi.fn(),
}));
vi.mock('@/auth/viewer', () => ({ getViewer }));
vi.mock('@/lib/welcome/states', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/welcome/states')>()),
  readWelcomeStates,
}));

const { GET } = await import('./route');

const VIEWER = { accessToken: 'token-a', id: 'a', role: 'user' };

const call = (query: string) =>
  GET(
    new NextRequest(`https://www.tvseri.es/api/me/welcome/states?${query}`),
    undefined,
  );

beforeEach(() => {
  getViewer.mockReset().mockResolvedValue(VIEWER);
  readWelcomeStates.mockReset().mockResolvedValue({ states: [] });
});

describe('GET /api/me/welcome/states', () => {
  it('is a 401 signed out, without a read', async () => {
    getViewer.mockResolvedValue(null);
    expect((await call('ids=1399')).status).toBe(401);
    expect(readWelcomeStates).not.toHaveBeenCalled();
  });

  it('reads the asked ids’ states, private', async () => {
    const res = await call('ids=1399,136315');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(readWelcomeStates).toHaveBeenCalledWith('token-a', [1399, 136315]);
  });

  it('refuses ids it can’t read', async () => {
    expect((await call('ids=')).status).toBe(400);
    expect((await call('ids=1,x')).status).toBe(400);
  });
});
