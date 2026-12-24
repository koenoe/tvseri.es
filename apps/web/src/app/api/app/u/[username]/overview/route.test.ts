import type { Overview } from '@tvseri.es/schemas';
import { describe, expect, it, vi } from 'vitest';

import {
  appRequest,
  changeApiAnswer,
  failApiReads,
  paramsOf,
} from '../../../_lib/testing/appCall';
import { expectContract } from '../../../_lib/testing/contract';
import '../../../_lib/testing/stubbedDoor';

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

  it('names Catching up’s next episode when Up next has its title', async () => {
    const { owner } = await overviewOf('alex');
    expect(owner.catchingUp.items[0]).toMatchObject({
      nextCode: 'S05E05',
      nextTitle: 'The Last Supper, Part 1',
      title: 'The Chosen',
    });
  });

  it('says a complete season of a cancelled series is cancelled once', async () => {
    changeApiAnswer('/me/overview', (body) => {
      const overview = body as Overview;
      return {
        ...overview,
        outNow: overview.outNow.map((item) => ({
          ...item,
          cancelled: true,
          episodes: 8,
          kind: 'season-complete',
        })),
      };
    });
    const { owner } = await overviewOf('alex');
    const [item] = owner.outNow.items;
    expect(item.subtitle).toBe('Season 4 complete · cancelled');
    // builds up to 1.0's first add the word again when this says true
    expect(item.cancelled).toBe(false);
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

  it("heads a member's watchlist with the shelf's total, not the posters shown", async () => {
    const body = await overviewOf('juno');
    expect(body.visitor.watchlist.count).toBe(31);
    expect(body.visitor.watchlist.posters.length).toBeLessThanOrEqual(5);
  });

  it('heads the watchlist with the posters shown when its counter did not load', async () => {
    failApiReads(/^\/user\/[^/]+\/list\/watchlist\/count$/);
    const body = await overviewOf('juno');
    expect(body.visitor.watchlist.posters.length).toBeGreaterThan(0);
    expect(body.visitor.watchlist.count).toBe(
      body.visitor.watchlist.posters.length,
    );
  });

  it('heads a watchlist without posters with 0, as the web does', async () => {
    failApiReads(/^\/user\/[^/]+\/list\/watchlist$/);
    const body = await overviewOf('juno');
    expect(body.visitor.watchlist).toEqual({ count: 0, posters: [] });
  });

  it("heads the favourites with the shelf's total, for the owner and a member", async () => {
    const owner = await overviewOf('alex');
    expect(owner.favourites.items.length).toBeLessThanOrEqual(5);
    expect(owner.favourites.totalCount).toBe(98);
    const member = await overviewOf('juno');
    expect(member.favourites.totalCount).toBe(86);
  });

  it('counts the series in the year so far, for the owner and a member', async () => {
    const owner = await overviewOf('alex');
    expect(owner.yearSoFar.sentence).toMatch(
      /^137 episodes of 18 series so far, /,
    );
    const member = await overviewOf('juno');
    expect(member.yearSoFar.sentence).toMatch(
      /^1,287 episodes of 161 series so far, /,
    );
  });

  it('returns dayZero owner overview for a new account', async () => {
    const { PEOPLE } = await import(
      '../../../../../../../e2e/stub-api/fixtures/user-profile/people.ts'
    );
    const ninaUser = PEOPLE.nina.user as { createdAt: string };
    const previousCreatedAt = ninaUser.createdAt;
    // After renames began stamping the username (13 Dec 2026), as every new
    // account is: her own handle counts only once she keeps or changes it
    ninaUser.createdAt = '2026-12-14T11:00:00.000Z';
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
      // day one: Finish setting up leads back into the welcome
      expect(body.owner.setup).toMatchObject({
        doneCount: expect.any(Number),
        title: 'Finish setting up',
        total: 5,
      });
      await expectContract('profile-overview', 'day-zero', body);
    } finally {
      ninaUser.createdAt = previousCreatedAt;
    }
  });

  describe('the owner’s Finish setting up read', () => {
    const setupReads = () =>
      vi
        .mocked(fetch)
        .mock.calls.filter(
          ([input]) => new URL(String(input)).pathname === '/me/setup',
        ).length;

    const ninaOverview = async () => {
      const { PEOPLE } = await import(
        '../../../../../../../e2e/stub-api/fixtures/user-profile/people.ts'
      );
      const res = await GET(
        appRequest('/u/nina/overview', { viewer: PEOPLE.nina.user.id }),
        paramsOf({ username: 'nina' }),
      );
      expect(res.status).toBe(200);
      return res.json();
    };

    it('skips GET /me/setup once an app was connected', async () => {
      const { PEOPLE } = await import(
        '../../../../../../../e2e/stub-api/fixtures/user-profile/people.ts'
      );
      const { settingsOf } = await import(
        '../../../../../../../e2e/stub-api/fixtures/settings/store.ts'
      );
      const settings = settingsOf(PEOPLE.nina.user.id);
      if (!settings) {
        throw new Error('nina has no settings state');
      }
      const user = settings.user;
      // what `GET /me` answers: a sync or Plex was connected once
      settings.user = { ...user, appConnectedAt: Date.now() };
      try {
        const body = await ninaOverview();
        expect(body.owner.setup).toBeNull();
        expect(setupReads()).toBe(0);
      } finally {
        settings.user = user;
      }
    });

    it('still asks while the card may be open', async () => {
      await ninaOverview();
      expect(setupReads()).toBe(1);
    });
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
