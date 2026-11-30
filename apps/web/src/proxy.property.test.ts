import fc from 'fast-check';
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SESSION_COOKIE_NAME, USER_DISPLAY_COOKIE_NAME } from './auth/cookies';
import type { UserCheck } from './auth/me';
import type { SessionState } from './auth/session';
import { tokensArb } from './auth/testing/sessionArbitraries';
import { proxy } from './proxy';

/**
 * The proxy applies `decide` and `afterUserCheck` to the response and the
 * forwarded request. The session's state and `/me`'s answer are generated;
 * what reaches the browser and the route is checked.
 */
const boundaries = vi.hoisted(() => ({
  checkUser: vi.fn<(accessToken: string) => Promise<UserCheck>>(),
  resolveSession: vi.fn<() => Promise<SessionState>>(),
}));
vi.mock('./auth/session', () => ({
  resolveSession: boundaries.resolveSession,
}));
vi.mock('./auth/me', () => ({ checkUser: boundaries.checkUser }));

const SEED = { seed: 20261130 };

// Real session cookies are compact JWEs: base64url and dots
const cookieValueArb = fc.stringMatching(/^[A-Za-z0-9_.-]{1,40}$/);
const usernameArb = fc.stringMatching(/^[a-z0-9_-]{0,12}$/);

const stateArb: fc.Arbitrary<SessionState> = fc.oneof(
  fc.constant({ status: 'none' as const }),
  fc.constant({ status: 'invalid' as const }),
  fc.constant({ status: 'stale' as const }),
  tokensArb.map((tokens) => ({ status: 'valid' as const, tokens })),
  fc.tuple(tokensArb, cookieValueArb).map(([tokens, cookie]) => ({
    cookie,
    status: 'refreshed' as const,
    tokens,
  })),
);

// `/me`'s answer, with names a cookie header carries as they are
const checkArb: fc.Arbitrary<UserCheck> = fc.oneof(
  usernameArb.map((username) => ({
    kind: 'user' as const,
    user: {
      createdAt: '2024-01-01T00:00:00.000Z',
      id: 'user-1',
      role: 'user' as const,
      username,
      version: 1,
    },
  })),
  fc.constant({ kind: 'gone' as const }),
  fc.constant({ kind: 'unknown' as const }),
);

const pathArb = fc.constantFrom(
  '/',
  '/1396/breaking-bad',
  '/api/region',
  '/api/me/library-ids',
  '/api/u/juno/watched',
  '/api/admin/series/1/images',
);

function request(
  path: string,
  cookies: Readonly<Record<string, string | undefined>>,
): NextRequest {
  const cookie = Object.entries(cookies)
    .filter(([, value]) => value !== undefined)
    .map(([name, value]) => `${name}=${value}`)
    .join('; ');
  return new NextRequest(`https://www.tvseri.es${path}`, {
    headers: { cookie },
  });
}

/** The cookies the route sees: Next's forwarded request cookie header */
const forwardedCookies = (res: Response) =>
  res.headers.get('x-middleware-request-cookie');

describe('proxy: properties', () => {
  beforeEach(() => {
    vi.stubEnv('SECRET_KEY', 'test-secret');
  });

  it('writes the session and display cookies the way the session’s state and /me say (auth-6, auth-15, auth-17)', async () => {
    await fc.assert(
      fc.asyncProperty(
        stateArb,
        checkArb,
        pathArb,
        fc.option(usernameArb, { nil: undefined }),
        async (state, check, path, displayCookie) => {
          boundaries.resolveSession.mockReset().mockResolvedValue(state);
          boundaries.checkUser.mockReset().mockResolvedValue(check);

          const res = await proxy(
            request(path, {
              [SESSION_COOKIE_NAME]: state.status === 'none' ? undefined : 'x',
              [USER_DISPLAY_COOKIE_NAME]: displayCookie,
            }),
          );
          const session = res.cookies.get(SESSION_COOKIE_NAME);
          const display = res.cookies.get(USER_DISPLAY_COOKIE_NAME);
          const asked = boundaries.checkUser.mock.calls.length > 0;
          const gone = asked && check.kind === 'gone';

          // The one reader that may refresh (auth-9)
          expect(boundaries.resolveSession).toHaveBeenCalledWith(
            state.status === 'none' ? undefined : 'x',
            { context: 'Proxy', mode: 'refresh' },
          );

          // (auth-14) a user API without a usable session never runs: 401
          // when signed out, 503 (never cached, retried) when stale
          const isProtected = /^\/api\/(?:u|me|admin)\//.test(path);
          const signedOut =
            state.status === 'none' || state.status === 'invalid' || gone;
          if (isProtected && signedOut) {
            expect(res.status).toBe(401);
          } else if (isProtected && state.status === 'stale') {
            expect(res.status).toBe(503);
            expect(res.headers.get('cache-control')).toBe('private, no-store');
            expect(res.headers.get('retry-after')).toBe('5');
          } else {
            expect(res.status).toBe(200);
          }

          // /me is asked only to renew the display cookie
          const renews =
            state.status === 'refreshed' ||
            (state.status === 'valid' && displayCookie === undefined);
          expect(asked).toBe(renews);
          if (asked && 'tokens' in state) {
            expect(boundaries.checkUser).toHaveBeenCalledWith(
              state.tokens.accessToken,
            );
          }

          // (auth-6) a refresh sets its cookie on the response and on the
          // request the route reads, unless /me said the account is gone
          if (state.status === 'refreshed' && !gone) {
            expect(session?.value).toBe(state.cookie);
            expect(forwardedCookies(res)).toContain(
              `${SESSION_COOKIE_NAME}=${state.cookie}`,
            );
          } else if (state.status === 'invalid' || gone) {
            expect(session?.value).toBe('');
          } else {
            expect(session).toBeUndefined();
          }

          // (auth-17) the display cookie goes whenever the session does
          if (session?.value === '') {
            expect(display?.value).toBe('');
          }
          // (auth-15) it is only ever written with a name, from /me or kept;
          // an empty value is always a deletion
          if (display?.value === '') {
            expect(display.expires).toEqual(new Date(0));
          }
          if (display && display.value !== '') {
            const expected =
              check.kind === 'user' ? check.user.username : displayCookie;
            expect(display.value).toBe(expected);
          }
          if (asked && check.kind === 'unknown') {
            expect(display?.value ?? displayCookie).toBe(displayCookie);
          }
        },
      ),
      { ...SEED, numRuns: 300 },
    );
  });

  it('touches no cookie and reads no session on a local server without the secret (auth-18)', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom('development', 'test'),
        fc.constantFrom(undefined, ''),
        pathArb,
        fc.option(cookieValueArb, { nil: undefined }),
        fc.option(usernameArb, { nil: undefined }),
        async (nodeEnv, secret, path, sessionCookie, displayCookie) => {
          vi.stubEnv('NODE_ENV', nodeEnv);
          vi.stubEnv('SECRET_KEY', secret);
          boundaries.resolveSession.mockReset();
          boundaries.checkUser.mockReset();

          const res = await proxy(
            request(path, {
              [SESSION_COOKIE_NAME]: sessionCookie,
              [USER_DISPLAY_COOKIE_NAME]: displayCookie,
            }),
          );

          expect(res.headers.get('set-cookie')).toBeNull();
          expect(boundaries.resolveSession).not.toHaveBeenCalled();
          expect(boundaries.checkUser).not.toHaveBeenCalled();
          const isProtected = /^\/api\/(?:u|me|admin)\//.test(path);
          expect(res.status).toBe(isProtected ? 401 : 200);
        },
      ),
      { ...SEED, numRuns: 100 },
    );
  });
});
