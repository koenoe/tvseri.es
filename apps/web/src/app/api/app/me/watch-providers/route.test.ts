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

const { PUT } = await import('./route');

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
});

describe('PUT /api/app/me/watch-providers', () => {
  it('saves streaming services and returns formatted icons', async () => {
    const res = await PUT(
      appRequest('/me/watch-providers', {
        body: JSON.stringify({ providerIds: [8, 337] }),
        method: 'PUT',
      }),
      undefined,
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.watchesOn.length).toBeGreaterThanOrEqual(1);
    await expectContract('profile-watch-providers', 'updated', body);
  });

  it('400s invalid JSON and 401s signed out', async () => {
    expect(
      (
        await PUT(
          appRequest('/me/watch-providers', { body: '{', method: 'PUT' }),
          undefined,
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await PUT(
          appRequest('/me/watch-providers', {
            body: JSON.stringify({ providerIds: [8] }),
            method: 'PUT',
            viewer: null,
          }),
          undefined,
        )
      ).status,
    ).toBe(401);
  });
});
