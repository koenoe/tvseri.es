import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  appRequest,
  paramsOf,
  useStubApi,
  verifyStubToken,
} from '../../../_lib/testing/appCall';
import { expectContract } from '../../../_lib/testing/contract';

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

describe('GET /api/app/u/[username]/circle', () => {
  it('returns the owner taste-ranked circle', async () => {
    const res = await GET(
      appRequest('/u/alex/circle'),
      paramsOf({ username: 'alex' }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.kind).toBe('owner');
    await expectContract('profile-circle', 'owner', body);
  });

  it('returns visitor following and followers lists', async () => {
    const res = await GET(
      appRequest('/u/juno/circle'),
      paramsOf({ username: 'juno' }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.kind).toBe('visitor');
    await expectContract('profile-circle', 'visitor', body);
  });

  it('requires sign-in and 404s unknown user', async () => {
    expect(
      (
        await GET(
          appRequest('/u/alex/circle', { viewer: null }),
          paramsOf({ username: 'alex' }),
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await GET(
          appRequest('/u/nobody-here/circle'),
          paramsOf({ username: 'nobody-here' }),
        )
      ).status,
    ).toBe(404);
  });
});
