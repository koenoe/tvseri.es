import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getViewer, readSetup } = vi.hoisted(() => ({
  getViewer: vi.fn(),
  readSetup: vi.fn(),
}));
vi.mock('@/auth/viewer', () => ({ getViewer }));
vi.mock('@/lib/welcome/account', () => ({ readSetup }));

const { GET } = await import('./route');

const NONE = {
  history: false,
  services: false,
  username: false,
  watched: false,
  watching: false,
};

const call = () =>
  GET(new NextRequest('https://www.tvseri.es/api/me/setup'), undefined);

beforeEach(() => {
  getViewer
    .mockReset()
    .mockResolvedValue({ accessToken: 'token-a', id: 'a', role: 'user' });
  readSetup.mockReset();
});

describe('GET /api/me/setup', () => {
  it('returns 401 signed out without reading setup', async () => {
    getViewer.mockResolvedValue(null);
    const res = await call();
    expect(res.status).toBe(401);
    expect(readSetup).not.toHaveBeenCalled();
  });

  it('answers the open setup as the hint keeps it, privately', async () => {
    readSetup.mockResolvedValue({
      doneCount: 4,
      hidden: false,
      parts: {
        ...NONE,
        services: true,
        username: true,
        watched: true,
        watching: true,
      },
      welcomeSeen: true,
    });
    const res = await call();
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(readSetup).toHaveBeenCalledWith('token-a');
    expect(await res.json()).toEqual({
      setup: { count: '4 of 5 done', next: 'history' },
    });
  });

  it('answers null once the server hides setup', async () => {
    readSetup.mockResolvedValue({
      doneCount: 0,
      hidden: true,
      parts: NONE,
      welcomeSeen: true,
    });
    const res = await call();
    expect(await res.json()).toEqual({ setup: null });
  });
});
