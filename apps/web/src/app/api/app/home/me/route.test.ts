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

describe('GET /api/app/home/me', () => {
  it('returns the viewer’s personal Home overlay', async () => {
    const res = await GET(appRequest('/home/me'), undefined);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-cache');
    const body = await res.json();
    expect(typeof body.day).toBe('string');
    expect(Array.isArray(body.watchedIds)).toBe(true);
    expect(Array.isArray(body.watchlistIds)).toBe(true);
    expect(Array.isArray(body.hiddenIds)).toBe(true);
    await expectContract('home-me', 'member', body);
  });

  it('requires a signed-in viewer', async () => {
    const res = await GET(appRequest('/home/me', { viewer: null }), undefined);
    expect(res.status).toBe(401);
  });
});
