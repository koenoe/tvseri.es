import fc from 'fast-check';
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import auth from './index';
import { missingUser } from './missingUser';
import type { SessionState } from './session';
import { sessionStateArb } from './testing/sessionArbitraries';
import { getViewer } from './viewer';

/**
 * `auth()`, `getViewer()` and `missingUser()` over every session state, token
 * check and `/me` answer: only a usable session with a verified token (and,
 * for `auth()`, a user from `/me`) reads as signed in; nothing outside the
 * proxy writes a cookie or ends a session.
 */
const boundaries = vi.hoisted(() => ({
  resolveSession: vi.fn<() => Promise<SessionState>>(),
  verify: vi.fn(),
}));
vi.mock('./session', () => ({ resolveSession: boundaries.resolveSession }));
vi.mock('./client', () => ({
  getAuthClient: () => ({ verify: boundaries.verify }),
}));

const cookieStore = vi.hoisted(() => ({
  delete: vi.fn(),
  get: vi.fn(() => ({ name: '__tvseries_session', value: 'cookie' })),
  set: vi.fn(),
}));
vi.mock('next/headers', () => ({ cookies: async () => cookieStore }));

const SEED = { seed: 20261130 };

const USER = {
  createdAt: '2024-01-01T00:00:00.000Z',
  id: 'user-1',
  role: 'user',
  username: 'margaux',
  version: 1,
};

type Verdict = 'user' | 'client' | 'refused' | 'throws';
type MeAnswer =
  | 'user'
  | 'gone'
  | 'unauthorized'
  | 'missing'
  | 'down'
  | 'unreachable'
  | 'malformed';

const verdictArb = fc.constantFrom<Verdict>(
  'user',
  'client',
  'refused',
  'throws',
);
const meArb = fc.constantFrom<MeAnswer>(
  'user',
  'gone',
  'unauthorized',
  'missing',
  'down',
  'unreachable',
  'malformed',
);

function arrange(state: SessionState, verdict: Verdict, me: MeAnswer) {
  boundaries.resolveSession.mockReset().mockResolvedValue(state);
  boundaries.verify.mockReset().mockImplementation(async () => {
    switch (verdict) {
      case 'user':
        return {
          subject: { properties: { id: 'user-1', role: 'user' }, type: 'user' },
        };
      case 'client':
        return { subject: { properties: {}, type: 'client' } };
      case 'refused':
        return { err: new Error('bad token') };
      case 'throws':
        throw new TypeError('keys unreachable');
    }
  });
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => {
      switch (me) {
        case 'user':
          return Response.json(USER);
        case 'gone':
          return Response.json(
            { message: 'AccountGone', status: 401 },
            { status: 401 },
          );
        case 'unauthorized':
          return Response.json(
            { message: 'Unauthorized', status: 401 },
            { status: 401 },
          );
        case 'missing':
          return Response.json({ message: 'Not Found' }, { status: 404 });
        case 'down':
          return Response.json({ message: 'Down' }, { status: 503 });
        case 'unreachable':
          throw new TypeError('fetch failed');
        case 'malformed':
          return Response.json({ id: 1 });
      }
    }),
  );
  cookieStore.set.mockClear();
  cookieStore.delete.mockClear();
}

const usable = (state: SessionState) =>
  state.status === 'valid' || state.status === 'refreshed';

const routeRequest = () =>
  new NextRequest('https://www.tvseri.es/api/region', {
    headers: { cookie: '__tvseries_session=cookie' },
  });

describe('session readers outside the proxy: properties (auth-19)', () => {
  beforeEach(() => {
    vi.stubEnv('SECRET_KEY', 'test-secret');
    vi.stubEnv('API_URL', 'https://api.test');
    vi.stubEnv('API_KEY', 'key');
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  it('auth() has a user only for a usable, verified session that /me knows, and writes no cookie', async () => {
    await fc.assert(
      fc.asyncProperty(
        sessionStateArb,
        verdictArb,
        meArb,
        fc.boolean(),
        async (state, verdict, me, inRoute) => {
          arrange(state, verdict, me);
          const session = await (inRoute ? auth(routeRequest()) : auth());

          // Freshly refreshed tokens skip verification
          const verified = state.status === 'refreshed' || verdict === 'user';
          const signedIn = usable(state) && verified && me === 'user';
          expect(session.user !== null).toBe(signedIn);
          if (!signedIn) {
            expect(session).toEqual({
              accessToken: null,
              expiresAt: null,
              user: null,
            });
          } else if ('tokens' in state) {
            expect(session.accessToken).toBe(state.tokens.accessToken);
          }
          expect(cookieStore.set).not.toHaveBeenCalled();
          expect(cookieStore.delete).not.toHaveBeenCalled();
        },
      ),
      { ...SEED, numRuns: 200 },
    );
  });

  it('getViewer() is the verified user subject of a usable session, without /me, and writes no cookie', async () => {
    await fc.assert(
      fc.asyncProperty(
        sessionStateArb,
        verdictArb,
        meArb,
        fc.boolean(),
        async (state, verdict, me, inRoute) => {
          arrange(state, verdict, me);
          const viewer = await (inRoute
            ? getViewer(routeRequest())
            : getViewer());

          expect(viewer !== null).toBe(usable(state) && verdict === 'user');
          if (viewer && 'tokens' in state) {
            expect(viewer).toEqual({
              accessToken: state.tokens.accessToken,
              id: 'user-1',
              role: 'user',
            });
          }
          expect(fetch).not.toHaveBeenCalled();
          expect(cookieStore.set).not.toHaveBeenCalled();
          expect(cookieStore.delete).not.toHaveBeenCalled();
        },
      ),
      { ...SEED, numRuns: 200 },
    );
  });

  it('missingUser() is unauthenticated only without a viewer or for a gone account; an outage is failed', async () => {
    await fc.assert(
      fc.asyncProperty(
        sessionStateArb,
        verdictArb,
        meArb,
        async (state, verdict, me) => {
          arrange(state, verdict, me);
          const hasViewer = usable(state) && verdict === 'user';

          await expect(missingUser()).resolves.toBe(
            !hasViewer || me === 'gone' ? 'unauthenticated' : 'failed',
          );
        },
      ),
      { ...SEED, numRuns: 200 },
    );
  });

  it('hands a prerender’s end back to Next from the token check and /me', async () => {
    // what fetch() rejects with once a prerender (a prefetch) completes
    const ended = Object.assign(new Error('prerender is complete'), {
      digest: 'HANGING_PROMISE_REJECTION',
    });
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom('verify', 'me', 'both'),
        sessionStateArb.filter((state) => state.status === 'valid'),
        async (where, state) => {
          arrange(state, 'user', 'user');
          if (where !== 'me') {
            boundaries.verify.mockRejectedValue(ended);
          }
          if (where !== 'verify') {
            vi.stubGlobal('fetch', vi.fn().mockRejectedValue(ended));
          }
          await expect(auth()).rejects.toBe(ended);
        },
      ),
      { ...SEED, numRuns: 20 },
    );
  });
});
