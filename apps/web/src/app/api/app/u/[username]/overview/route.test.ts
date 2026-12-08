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

describe('GET /api/app/u/[username]/overview', () => {
  it('returns the owner overview', async () => {
    const res = await GET(
      appRequest('/u/alex/overview'),
      paramsOf({ username: 'alex' }),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-cache');
    const body = await res.json();
    expect(body.identity.isOwner).toBe(true);
    expect(body.owner).not.toBeNull();
    expect(body.visitor).toBeNull();
    await expectContract('profile-overview', 'owner', body);
  });

  it('returns a visitor overview with compatibility match', async () => {
    const res = await GET(
      appRequest('/u/juno/overview'),
      paramsOf({ username: 'juno' }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.identity.isOwner).toBe(false);
    expect(body.owner).toBeNull();
    expect(body.visitor).not.toBeNull();
    await expectContract('profile-overview', 'visitor', body);
  });

  it('returns dayZero owner overview for a new account', async () => {
    const { PEOPLE } = await import(
      '../../../../../../../e2e/stub-api/fixtures/user-profile/people.ts'
    );
    const ninaUser = PEOPLE.nina.user as { createdAt: string };
    const previousCreatedAt = ninaUser.createdAt;
    ninaUser.createdAt = '2026-11-12T11:00:00.000Z';
    try {
      const res = await GET(
        appRequest('/u/nina/overview', { viewer: PEOPLE.nina.user.id }),
        paramsOf({ username: 'nina' }),
      );
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.identity.isOwner).toBe(true);
      expect(body.identity.isDayZero).toBe(true);
      await expectContract('profile-overview', 'day-zero', body);
    } finally {
      ninaUser.createdAt = previousCreatedAt;
    }
  });

  it('requires a signed-in viewer', async () => {
    const res = await GET(
      appRequest('/u/alex/overview', { viewer: null }),
      paramsOf({ username: 'alex' }),
    );
    expect(res.status).toBe(401);
  });

  it('returns 404 for unknown username', async () => {
    const res = await GET(
      appRequest('/u/no-such-person/overview'),
      paramsOf({ username: 'no-such-person' }),
    );
    expect(res.status).toBe(404);
  });
});
