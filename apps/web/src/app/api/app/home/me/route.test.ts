import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  appRequest,
  useStubApi,
  verifyStubToken,
} from '../../_lib/testing/appCall';
import { expectContract } from '../../_lib/testing/contract';

const [{ FIXTURE_TODAY }, { settingsOf }, { VIEWERS }] = await Promise.all([
  import('../../../../../../e2e/fixtures/home/base.ts'),
  import('../../../../../../e2e/stub-api/fixtures/settings/store.ts'),
  import('../../../../../../e2e/stub-api/fixtures/show/store.ts'),
]);

const authClient = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
}));

const { GET } = await import('./route');

beforeEach(async () => {
  await useStubApi();
  vi.setSystemTime(Date.parse(`${FIXTURE_TODAY}T12:00:00Z`));
  authClient.verify.mockImplementation(verifyStubToken);
});

describe('GET /api/app/home/me', () => {
  it('returns the viewer’s personal Home overlay', async () => {
    const res = await GET(appRequest('/home/me'), undefined);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-cache');
    const body = await res.json();
    expect(typeof body.day).toBe('string');
    expect(Array.isArray(body.watchedIds)).toBe(true);
    expect(Array.isArray(body.watchlistIds)).toBe(true);
    expect(Array.isArray(body.hiddenIds)).toBe(true);
    expect(Array.isArray(body.startedIds)).toBe(true);
    expect(body.pickOne === null || Array.isArray(body.pickOne)).toBe(true);
    await expectContract('home-me', 'member', body);
  });

  it('words each Continue watching card’s facts line as the web’s card does', async () => {
    const res = await GET(appRequest('/home/me'), undefined);
    const body = await res.json();
    const factsOf = (title: string) =>
      body.continueWatching.items.find(
        (item: { title: string }) => item.title === title,
      )?.facts;
    // airing: runtime, Latest episode (wide only), the season's next date
    expect(factsOf('Dexter: Resurrection')).toEqual([
      {
        highlight: false,
        icon: 'clock',
        kind: 'runtime',
        text: '58m',
        wideOnly: false,
      },
      {
        highlight: true,
        icon: 'onAir',
        kind: 'latest',
        text: 'Latest episode',
        wideOnly: true,
      },
      {
        highlight: false,
        icon: 'calendar',
        kind: 'next',
        text: 'Next Tue Nov 17',
        wideOnly: false,
      },
    ]);
    // a finale: runtime, Season finale, Next season TBA
    expect(factsOf('Black Doves')).toEqual([
      {
        highlight: false,
        icon: 'clock',
        kind: 'runtime',
        text: '52m',
        wideOnly: false,
      },
      {
        highlight: true,
        icon: 'flag',
        kind: 'finale',
        text: 'Season finale',
        wideOnly: true,
      },
      {
        highlight: false,
        icon: 'calendar',
        kind: 'next',
        text: 'Next season TBA',
        wideOnly: false,
      },
    ]);
    // a season out in full: Aired month, runtime, what is left; another
    // season's date is no next of this one
    expect(factsOf('The Chosen')).toEqual([
      {
        highlight: false,
        icon: 'calendar',
        kind: 'aired',
        text: 'Aired Oct 2026',
        wideOnly: false,
      },
      {
        highlight: false,
        icon: 'clock',
        kind: 'runtime',
        text: '58m',
        wideOnly: false,
      },
      {
        highlight: false,
        icon: 'season',
        kind: 'left',
        text: '4 left · 3h 52m',
        wideOnly: false,
      },
    ]);
  });

  it('includes library.started and excludes watchlist-only series from startedIds', async () => {
    const stub = vi.mocked(fetch).getMockImplementation();
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      const url = new URL(String(input));
      if (url.pathname === '/me/library-ids') {
        return Response.json({
          favorites: [],
          inProgress: [136315],
          started: [900004],
          stopped: [],
          watched: [34307],
          watchlist: [76331],
        });
      }
      return (
        stub?.(input, init) ??
        Promise.reject(new Error('unexpected unmocked fetch'))
      );
    });
    const res = await GET(appRequest('/home/me'), undefined);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.startedIds).toEqual([34307, 136315, 900004]);
    expect(body.startedIds).not.toContain(76331);
  });

  it('requires a signed-in viewer', async () => {
    const res = await GET(appRequest('/home/me', { viewer: null }), undefined);
    expect(res.status).toBe(401);
  });

  it('passes AccountGone through so the app signs out instead of caching empty state', async () => {
    const state = settingsOf(VIEWERS.kit.id);
    if (!state) {
      throw new Error('kit has no settings state');
    }
    state.deletionRequestedAt = Date.now();
    try {
      const res = await GET(
        appRequest('/home/me', { viewer: VIEWERS.kit.id }),
        undefined,
      );
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: 'AccountGone' });
    } finally {
      delete state.deletionRequestedAt;
    }
  });

  it('fails with 502 instead of caching empty library state when library-ids fails', async () => {
    const stub = vi.mocked(fetch).getMockImplementation();
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      const url = new URL(String(input));
      if (url.pathname === '/me/library-ids') {
        return Response.json({ message: 'Outage' }, { status: 500 });
      }
      return (
        stub?.(input, init) ??
        Promise.reject(new Error('unexpected unmocked fetch'))
      );
    });
    const res = await GET(appRequest('/home/me'), undefined);
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: 'Failed' });
  });
});
