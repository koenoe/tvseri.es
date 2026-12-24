import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  answerApiReads,
  appRequest,
  failApiReads,
  paramsOf,
  useStubApi,
  verifyStubToken,
} from '../../../../../../_lib/testing/appCall';
import { expectContract } from '../../../../../../_lib/testing/contract';

const authClient = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));
// The cached reads (`'use cache'`) run uncached here, against the stub API
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
}));

const { GET } = await import('./route');

const get = (
  id: string,
  season: string,
  episode: string,
  viewer?: string | null,
) =>
  GET(
    appRequest(`/series/${id}/seasons/${season}/episodes/${episode}`, {
      viewer,
    }),
    paramsOf({ episode, id, season }),
  );

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
});

describe('GET /api/app/series/:id/seasons/:season/episodes/:episode', () => {
  it('answers for everyone with no record and no Next up, for the CDN to keep', async () => {
    const res = await get('136315', '2', '5', null);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe(
      'public, s-maxage=86400, stale-while-revalidate=21600',
    );
    const body = await res.json();
    expect(body).toMatchObject({
      code: 'S02E05',
      next: { episodeNumber: 6, seasonNumber: 2 },
      record: null,
      sub: null,
    });
    await expectContract('episode', 'signed-out', body);
  });

  it.each([
    ['ratings', /\/ratings$/],
    ['regulars', /^\/series\/\d+\/credits$/],
  ])(
    'keeps the answer only briefly while its %s can’t be read',
    async (_, part) => {
      failApiReads(part);
      const res = await get('136315', '2', '5', null);
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe(
        'public, s-maxage=30, stale-while-revalidate=86400',
      );
    },
  );

  // The API answers an outage of OMDb and an unrated season alike
  it('keeps an unrated episode for the day, like any other', async () => {
    answerApiReads([/\/ratings$/], () => Response.json({ ratings: {} }));
    const res = await get('136315', '2', '5', null);
    expect(res.headers.get('cache-control')).toBe(
      'public, s-maxage=86400, stale-while-revalidate=21600',
    );
  });

  it('answers a signed-in request the same: the record is /me’s', async () => {
    const anonymous = await (await get('136315', '3', '5', null)).json();
    expect(await (await get('136315', '3', '5')).json()).toEqual(anonymous);
  });

  it('is 404 for an episode past the season’s end', async () => {
    expect((await get('136315', '1', '9', null)).status).toBe(404);
  });
});
