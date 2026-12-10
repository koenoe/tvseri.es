import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  appRequest,
  failApiReads,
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

const overviewOf = async (username: string) => {
  const res = await GET(
    appRequest(`/u/${username}/overview`),
    paramsOf({ username }),
  );
  expect(res.status).toBe(200);
  return res.json();
};

/** The owner's lanes that read `/me/overview` */
const OVERVIEW_LANES = [
  'almostDone',
  'catchingUp',
  'comingUp',
  'outNow',
  'paused',
  'upNext',
] as const;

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
      // nothing yet is each lane's own empty value, never its failed null
      expect(body.owner.upNext).toEqual(expect.objectContaining({ items: [] }));
      expect(body.favourites).toEqual(expect.objectContaining({ items: [] }));
      expect(body.recentlyWatched).toEqual([]);
      await expectContract('profile-overview', 'day-zero', body);
    } finally {
      ninaUser.createdAt = previousCreatedAt;
    }
  });

  it('reads the follow state and the counts it has', async () => {
    const body = await overviewOf('juno');
    expect(typeof body.identity.following).toBe('boolean');
    expect(body.identity.countsFailed).toBe(false);
  });

  it('says it cannot tell when the follow state did not load (null, not "not following")', async () => {
    const body = await overviewOf('out-500-follow');
    expect(body.identity.isOwner).toBe(false);
    expect(body.identity.following).toBeNull();
    expect(body.identity.followsYou).toBe(false);
    expect(body.identity.countsFailed).toBe(false);
    await expectContract('profile-overview', 'visitor-follow-failed', body);
  });

  it('marks counts that did not load as failed, not as zero episodes', async () => {
    const body = await overviewOf('out-500-counts');
    expect(body.identity.countsFailed).toBe(true);
    expect(body.identity.episodesCount).toBe(0);
    expect(typeof body.identity.following).toBe('boolean');
    await expectContract('profile-overview', 'visitor-counts-failed', body);
  });

  it('draws every lane of a failed read as failed (null), the others as they are', async () => {
    failApiReads('/me/overview');
    const body = await overviewOf('alex');
    for (const lane of OVERVIEW_LANES) {
      expect(body.owner[lane], lane).toBeNull();
    }
    expect(body.owner.circle).not.toBeNull();
    expect(body.owner.seasonLedger).not.toBeNull();
    expect(body.favourites).not.toBeNull();
    expect(body.recentlyWatched).not.toBeNull();
  });

  it('answers an owner whose reads all failed with failed lanes, never empty ones', async () => {
    failApiReads(
      '/me/overview',
      '/me/ledger',
      '/me/circle',
      /^\/user\/[^/]+\/list\/favorites$/,
      /^\/user\/[^/]+\/watched$/,
    );
    const body = await overviewOf('alex');
    for (const lane of [...OVERVIEW_LANES, 'circle', 'seasonLedger']) {
      expect(body.owner[lane], lane).toBeNull();
    }
    expect(body.favourites).toBeNull();
    expect(body.recentlyWatched).toBeNull();
    await expectContract('profile-overview', 'owner-outage', body);
  });

  it('answers a visitor whose favourites and history did not load with both failed', async () => {
    failApiReads(/^\/user\/[^/]+\/list\/favorites$/);
    const body = await overviewOf('out-500-history');
    expect(body.favourites).toBeNull();
    expect(body.recentlyWatched).toBeNull();
    expect(body.visitor).not.toBeNull();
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
