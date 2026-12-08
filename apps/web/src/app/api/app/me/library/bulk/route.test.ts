import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  appRequest,
  useStubApi,
  verifyStubToken,
} from '../../../_lib/testing/appCall';
import { expectContract } from '../../../_lib/testing/contract';

const authClient = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
  revalidateTag: () => undefined,
}));

const { POST } = await import('./route');

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
});

describe('POST /api/app/me/library/bulk', () => {
  it('applies a bulk library action and returns updated counts', async () => {
    const { SHOWS } = await import(
      '../../../../../../../e2e/stub-api/fixtures/user-profile/shows.ts'
    );
    const res = await POST(
      appRequest('/me/library/bulk', {
        body: JSON.stringify({
          action: 'favourites-add',
          seriesIds: [SHOWS.pitt.id],
        }),
        method: 'POST',
      }),
      undefined,
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.updatedCount).toBe(1);
    await expectContract('profile-bulk', 'favourites-add', body);
  });

  it('400s invalid payloads and 401s signed out', async () => {
    expect(
      (
        await POST(
          appRequest('/me/library/bulk', {
            body: '{"action":"nope"}',
            method: 'POST',
          }),
          undefined,
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await POST(
          appRequest('/me/library/bulk', {
            body: JSON.stringify({ action: 'stop', seriesIds: [1] }),
            method: 'POST',
            viewer: null,
          }),
          undefined,
        )
      ).status,
    ).toBe(401);
  });
});
