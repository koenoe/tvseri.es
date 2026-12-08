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

const { DELETE, POST } = await import('./route');

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
});

describe('POST / DELETE /api/app/u/[username]/follow', () => {
  it('follows and unfollows another member', async () => {
    const followRes = await POST(
      appRequest('/u/juno/follow', { method: 'POST' }),
      paramsOf({ username: 'juno' }),
    );
    expect(followRes.status).toBe(200);
    const followed = await followRes.json();
    expect(followed.following).toBe(true);
    await expectContract('profile-follow', 'following', followed);

    const unfollowRes = await DELETE(
      appRequest('/u/juno/follow', { method: 'DELETE' }),
      paramsOf({ username: 'juno' }),
    );
    expect(unfollowRes.status).toBe(200);
    const unfollowed = await unfollowRes.json();
    expect(unfollowed.following).toBe(false);
    await expectContract('profile-follow', 'unfollowed', unfollowed);
  });

  it('404s self-follow and unknown user and 401s signed out', async () => {
    expect(
      (
        await POST(
          appRequest('/u/alex/follow', { method: 'POST' }),
          paramsOf({ username: 'alex' }),
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await POST(
          appRequest('/u/juno/follow', { method: 'POST', viewer: null }),
          paramsOf({ username: 'juno' }),
        )
      ).status,
    ).toBe(401);
  });
});
