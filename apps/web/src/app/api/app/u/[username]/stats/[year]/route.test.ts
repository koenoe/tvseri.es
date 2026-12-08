import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  appRequest,
  paramsOf,
  useStubApi,
  verifyStubToken,
} from '../../../../_lib/testing/appCall';
import { expectContract } from '../../../../_lib/testing/contract';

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

describe('GET /api/app/u/[username]/stats/[year]', () => {
  it('answers publicly signed out for a finished year', async () => {
    const res = await GET(
      appRequest('/u/lena/stats/2025', { viewer: null }),
      paramsOf({ username: 'lena', year: '2025' }),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('vary')).toBe('x-client-platform, x-client-version');
    const body = await res.json();
    expect(body.year).toBe(2025);
    expect(body.isCurrentYear).toBe(false);
    await expectContract('profile-stats', 'year', body);
  });

  it('answers for the current year with shorter CDN cache', async () => {
    const res = await GET(
      appRequest('/u/lena/stats/2026', { viewer: null }),
      paramsOf({ username: 'lena', year: '2026' }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.isCurrentYear).toBe(true);
    await expectContract('profile-stats', 'current', body);
  });

  it('404s unknown username or invalid year', async () => {
    expect(
      (
        await GET(
          appRequest('/u/lena/stats/1999', { viewer: null }),
          paramsOf({ username: 'lena', year: '1999' }),
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await GET(
          appRequest('/u/no-such-user/stats/2025', { viewer: null }),
          paramsOf({ username: 'no-such-user', year: '2025' }),
        )
      ).status,
    ).toBe(404);
  });
});
