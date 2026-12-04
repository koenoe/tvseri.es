import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const { auth } = vi.hoisted(() => ({ auth: vi.fn() }));
vi.mock('@/auth', () => ({ default: auth }));
const { getViewer } = vi.hoisted(() => ({ getViewer: vi.fn() }));
vi.mock('@/auth/viewer', () => ({ getViewer }));

const { cookieViewer, routeViewer } = await import('./viewerContext');

const REQ = new NextRequest('https://www.tvseri.es/api/u/rae/watched');
const VIEWER = { accessToken: 'token', id: 'u-rae', role: 'user' } as const;
const USER = { id: 'u-rae', username: 'rae' };

beforeEach(() => {
  auth.mockReset().mockResolvedValue({ accessToken: 'token', user: USER });
});

describe('routeViewer', () => {
  it('is the verified viewer, with no profile read until one is asked for', () => {
    const ctx = routeViewer(VIEWER, REQ);
    expect(ctx).toMatchObject({ accessToken: 'token', id: 'u-rae' });
    expect(auth).not.toHaveBeenCalled();
  });

  it('reads the profile from the request once, however often it is asked', async () => {
    const ctx = routeViewer(VIEWER, REQ);
    expect(await ctx.user()).toBe(USER);
    expect(await ctx.user()).toBe(USER);
    expect(auth).toHaveBeenCalledTimes(1);
    expect(auth).toHaveBeenCalledWith(REQ);
  });

  it('has no profile when the account can’t be read', async () => {
    auth.mockResolvedValue({ accessToken: null, user: null });
    expect(await routeViewer(VIEWER, REQ).user()).toBeNull();
  });
});

describe('cookieViewer', () => {
  it('is null signed out', async () => {
    getViewer.mockResolvedValue(null);
    expect(await cookieViewer()).toBeNull();
  });

  it('reads the profile once, however often it is asked', async () => {
    getViewer.mockResolvedValue(VIEWER);
    const ctx = await cookieViewer();
    expect(auth).not.toHaveBeenCalled();
    expect(await ctx?.user()).toBe(USER);
    expect(await ctx?.user()).toBe(USER);
    expect(auth).toHaveBeenCalledTimes(1);
  });
});
