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

  it('undoes a stop with unstop, as the web’s bulk Undo does', async () => {
    const { SHOWS } = await import(
      '../../../../../../../e2e/stub-api/fixtures/user-profile/shows.ts'
    );
    const bulk = async (action: string) => {
      const res = await POST(
        appRequest('/me/library/bulk', {
          body: JSON.stringify({ action, seriesIds: [SHOWS.pitt.id] }),
          method: 'POST',
        }),
        undefined,
      );
      expect(res.status).toBe(200);
      return res.json();
    };
    const stopped = await bulk('stop');
    const unstopped = await bulk('unstop');
    expect(unstopped.updatedCount).toBe(1);
    expect(unstopped.counts.stopped).toBe(stopped.counts.stopped - 1);
  });

  it.each([
    [
      'more than the web’s 50 at once',
      Array.from({ length: 51 }, (_, i) => i + 1),
    ],
    ['a negative id', [-1]],
    ['a zero id', [0]],
    ['a fractional id', [1.5]],
  ])('400s %s, as the web’s bulk command does', async (_case, seriesIds) => {
    const res = await POST(
      appRequest('/me/library/bulk', {
        body: JSON.stringify({ action: 'stop', seriesIds }),
        method: 'POST',
      }),
      undefined,
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'InvalidRequest' });
  });

  it('takes 50 at once', async () => {
    const { SHOWS } = await import(
      '../../../../../../../e2e/stub-api/fixtures/user-profile/shows.ts'
    );
    const seriesIds = Array.from({ length: 50 }, () => SHOWS.pitt.id);
    const res = await POST(
      appRequest('/me/library/bulk', {
        body: JSON.stringify({ action: 'stop', seriesIds }),
        method: 'POST',
      }),
      undefined,
    );
    expect(res.status).toBe(200);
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
