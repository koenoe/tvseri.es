import { beforeEach, describe, expect, it, vi } from 'vitest';

import { VIEWERS } from '../../../../../../../e2e/stub-api/fixtures/show/store.ts';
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

const get = (id: string, viewer?: string | null) =>
  GET(appRequest(`/series/${id}/history`, { viewer }), paramsOf({ id }));

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
});

describe('GET /api/app/series/:id/history', () => {
  it('returns every regular season with the viewer’s marks and dates', async () => {
    const res = await get('136315');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-cache');
    const body = await res.json();
    expect(body.watchedCount).toBe(21);
    expect(body.airedCount).toBe(47);
    expect(body.neverAskBefore).toBe(false);
    expect(body.seasons).toHaveLength(5);
    expect(body.seasons[0]).toMatchObject({
      name: 'Season 1',
      seasonNumber: 1,
      skippedCount: 0,
      watchedCount: 8,
    });
    expect(body.seasons[1]).toMatchObject({
      seasonNumber: 2,
      skippedCount: 1,
      watchedCount: 9,
    });
    expect(body.seasons[2]).toMatchObject({
      seasonNumber: 3,
      watchedCount: 4,
    });
    await expectContract('series-history', 'partway', body);
  });

  it('returns an empty watched history for a new viewer', async () => {
    const res = await get('136315', VIEWERS.nina.id);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.watchedCount).toBe(0);
    expect(body.airedCount).toBe(47);
    await expectContract('series-history', 'new', body);
  });

  it('is 401 signed out', async () => {
    const res = await get('136315', null);
    expect(res.status).toBe(401);
  });

  it('is 404 for an invalid id', async () => {
    const res = await get('abc');
    expect(res.status).toBe(404);
  });
});
