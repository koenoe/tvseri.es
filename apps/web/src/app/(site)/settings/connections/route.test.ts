import type { ConnectionStatus } from '@tvseri.es/schemas';
import { unstable_doesMiddlewareMatch as doesProxyMatch } from 'next/experimental/testing/server';
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SESSION_COOKIE_NAME } from '@/auth/cookies';
import { getViewer } from '@/auth/viewer';
import { loadConnectionStatuses } from '@/lib/connections/loadStatuses';
import { config } from '@/proxy';

import { GET } from './route';

vi.mock('@/auth/viewer', () => ({ getViewer: vi.fn() }));
vi.mock('@/lib/connections/loadStatuses', () => ({
  loadConnectionStatuses: vi.fn(),
}));

const VIEWER = {
  accessToken: 'session-token',
  id: 'USER-SESSION',
  role: 'user',
} as const;

const LINKED: ConnectionStatus = {
  connected: true,
  lastSyncedAt: 1,
  latest: null,
  profileName: 'Robin',
  recent: [],
  resumeFrom: null,
  status: 'ok',
  sync: null,
  total: null,
  unresolvedCount: 0,
  week: [],
};

/**
 * As the extension's worker asks: no same-origin header (Chrome sends
 * `cross-site` or `none` by version, with or without an Origin), so the
 * session cookie alone says who
 */
const get = (headers: Readonly<Record<string, string>> = {}) =>
  GET(
    new NextRequest('https://www.tvseri.es/settings/connections', { headers }),
  );

beforeEach(() => {
  vi.mocked(getViewer).mockReset().mockResolvedValue(VIEWER);
  vi.mocked(loadConnectionStatuses).mockReset();
});

describe('GET /settings/connections', () => {
  // Never refreshed here (proxyMatcher.test.ts says why): the proxy skips it
  it('runs without the proxy, so nothing rotates the session', () => {
    expect(
      doesProxyMatch({
        config,
        cookies: { [SESSION_COOKIE_NAME]: 'cookie' },
        url: '/settings/connections',
      }),
    ).toBe(false);
  });

  it('answers the signed-in member’s services, never stored', async () => {
    vi.mocked(loadConnectionStatuses).mockResolvedValue({
      netflix: LINKED,
      prime: { ...LINKED, connected: false },
    });
    const res = await get();
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    const { account, services } = await res.json();
    expect(account).toBe('USER-SESSION');
    expect(services.netflix).toEqual({
      linked: true,
      problem: false,
      profile: 'Robin',
      words: 'Syncing · Robin',
    });
    expect(services.prime).toEqual({ linked: false });
    expect(loadConnectionStatuses).toHaveBeenCalledWith('session-token');
  });

  it.each([
    [
      'cross-site, with the extension’s origin',
      {
        origin: 'chrome-extension://gnejijlljabmdidklojkipaflnpameok',
        'sec-fetch-site': 'cross-site',
      },
    ],
    ['none, without an origin', { 'sec-fetch-site': 'none' }],
  ])('answers the extension’s fetch (%s)', async (_, headers) => {
    vi.mocked(loadConnectionStatuses).mockResolvedValue({});
    expect((await get(headers)).status).toBe(200);
  });

  // An expired access token (nothing refreshes it here), or a cookie that
  // doesn't read: no sign-out, and the extension keeps what it knew
  it('a session cookie with no viewer behind it: 503, never signed out', async () => {
    vi.mocked(getViewer).mockResolvedValue(null);
    const res = await get({ cookie: `${SESSION_COOKIE_NAME}=stale` });
    expect(res.status).toBe(503);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(loadConnectionStatuses).not.toHaveBeenCalled();
  });

  it('signed out: 401, reading nothing', async () => {
    vi.mocked(getViewer).mockResolvedValue(null);
    const res = await get();
    expect(res.status).toBe(401);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(loadConnectionStatuses).not.toHaveBeenCalled();
  });
});
