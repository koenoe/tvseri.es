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
  const saves = () =>
    vi
      .mocked(fetch)
      .mock.calls.filter(
        ([url, init]) =>
          new URL(String(url)).pathname === '/me/watch-providers' &&
          init?.method === 'PUT',
      );

  it('saves streaming services and returns formatted icons', async () => {
    const res = await PUT(
      appRequest('/me/watch-providers', {
        body: JSON.stringify({ providerIds: [8, 337] }),
        method: 'PUT',
      }),
      undefined,
    );
    expect(res.status).toBe(200);
    expect(saves()).toHaveLength(1);
    const body = await res.json();
    expect(body.watchesOn.length).toBeGreaterThanOrEqual(1);
    await expectContract('profile-watch-providers', 'updated', body);
  });

  it('502s without saving when the region’s services can’t be read', async () => {
    const stub = vi.mocked(fetch).getMockImplementation();
    vi.mocked(fetch).mockImplementation((input, init) =>
      new URL(String(input)).pathname === '/discover/watch-providers'
        ? Promise.resolve(Response.json({}, { status: 503 }))
        : (stub?.(input, init) ?? Promise.reject(new Error('no stub'))),
    );
    const res = await PUT(
      appRequest('/me/watch-providers', {
        body: JSON.stringify({ providerIds: [8, 337] }),
        method: 'PUT',
      }),
      undefined,
    );
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: 'Failed' });
    expect(saves()).toEqual([]);
  });

  it('502s without saving a part of the list when a picked service can’t be named', async () => {
    const res = await PUT(
      appRequest('/me/watch-providers', {
        body: JSON.stringify({ providerIds: [8, 987654] }),
        method: 'PUT',
      }),
      undefined,
    );
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: 'Failed' });
    expect(saves()).toEqual([]);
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
