import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  appRequest,
  useStubApi,
  verifyStubToken,
} from '../../_lib/testing/appCall';
import { expectContract } from '../../_lib/testing/contract';

const authClient = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
}));

const { GET } = await import('./route');

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
});

describe('GET /api/app/search/me', () => {
  it('returns watched ids and member matches for @handle queries', async () => {
    const res = await GET(appRequest('/search/me?q=%40juno'), undefined);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-cache');
    const body = await res.json();
    expect(Array.isArray(body.members)).toBe(true);
    expect(Array.isArray(body.watchedIds)).toBe(true);
    await expectContract('search-me', 'handle', body);
  });

  it('requires a signed-in viewer', async () => {
    const res = await GET(
      appRequest('/search/me?q=bear', { viewer: null }),
      undefined,
    );
    expect(res.status).toBe(401);
  });

  it('passes AccountGone through instead of returning empty watchedIds', async () => {
    const stub = vi.mocked(fetch).getMockImplementation();
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      const url = new URL(String(input));
      if (url.pathname === '/me/library-ids') {
        return Response.json(
          { message: 'AccountGone', status: 401 },
          { status: 401 },
        );
      }
      return (
        stub?.(input, init) ??
        Promise.reject(new Error('unexpected unmocked fetch'))
      );
    });
    const res = await GET(appRequest('/search/me?q=%40juno'), undefined);
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'AccountGone' });
  });

  it('fails with 502 when library-ids fails instead of returning empty watchedIds', async () => {
    const stub = vi.mocked(fetch).getMockImplementation();
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      const url = new URL(String(input));
      if (url.pathname === '/me/library-ids') {
        return Response.json({ message: 'Outage' }, { status: 500 });
      }
      return (
        stub?.(input, init) ??
        Promise.reject(new Error('unexpected unmocked fetch'))
      );
    });
    const res = await GET(appRequest('/search/me?q=bear'), undefined);
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: 'Failed' });
  });
});
