import fc from 'fast-check';
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { encryptToken } from '@/auth/crypto';
import { toSafeReturnTo } from '@/auth/returnTo';
import { fakeCookieStore, lastWrite } from '@/auth/testing/fakeCookieStore';

import { GET as callback } from './callback/route';
import { GET as login } from './login/route';
import { POST as logout } from './logout/route';
import { signInErrorPath } from './redirect';

vi.mock('next/headers', async () => {
  const { fakeCookieStore } = await import('@/auth/testing/fakeCookieStore');
  return { cookies: async () => fakeCookieStore };
});

const authClient = vi.hoisted(() => ({
  authorize: vi.fn(),
  exchange: vi.fn(),
}));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));

const me = vi.hoisted(() => ({ checkUser: vi.fn() }));
vi.mock('@/auth/me', () => me);

// deleteSession revokes the refresh token after the response
vi.mock('next/server', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/server')>()),
  after: vi.fn(),
}));

const SEED = { seed: 20261130 };
const LOGIN_COOKIE = '__tvseries_login';

/** Whatever host and forwarding headers a request claims */
const requestArb = fc.record({
  forwarded: fc.option(fc.domain(), { nil: undefined }),
  host: fc.domain(),
  scheme: fc.constantFrom('http', 'https'),
});
const siteArb = fc.constantFrom(
  'https://www.tvseri.es',
  'https://www.pr-12.dev.tvseri.es',
);

const requestFor = (
  {
    forwarded,
    host,
    scheme,
  }: Readonly<{
    forwarded?: string;
    host: string;
    scheme: string;
  }>,
  path: string,
) =>
  new NextRequest(`${scheme}://${host}${path}`, {
    headers: forwarded
      ? { 'x-forwarded-host': forwarded, 'x-forwarded-proto': scheme }
      : {},
  });

const returnToArb = fc.oneof(
  fc.constantFrom('/u/juno', '/1396?season=2', '//evil.com', '/\\evil.com'),
  fc.webPath(),
);

describe('sign-in routes: properties (auth-23)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('SECRET_KEY', 'test-secret');
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    authClient.authorize.mockResolvedValue({
      challenge: { state: 'state-2', verifier: 'verifier-2' },
      url: 'https://auth.tvseri.es/authorize?client_id=website&state=state-2',
    });
    authClient.exchange.mockResolvedValue({
      err: false,
      tokens: { access: 'access-1', expiresIn: 3600, refresh: 'refresh-1' },
    });
    me.checkUser.mockResolvedValue({ kind: 'unknown' });
  });

  it('login and callback use one redirect URI, from the configured origin, whatever the request says', async () => {
    await fc.assert(
      fc.asyncProperty(requestArb, siteArb, async (req, site) => {
        vi.stubEnv('SITE_URL', site);
        const expected = `${site}/api/auth/callback`;

        fakeCookieStore.reset({});
        await login(requestFor(req, '/api/auth/login?returnTo=%2F'));
        expect(authClient.authorize).toHaveBeenLastCalledWith(
          expected,
          'code',
          { pkce: true },
        );

        fakeCookieStore.reset({
          [LOGIN_COOKIE]: JSON.stringify({
            returnTo: '/',
            startedAt: 0,
            state: 'state-1',
            verifier: 'verifier-1',
          }),
        });
        await callback(
          requestFor(req, '/api/auth/callback?code=code-1&state=state-1'),
        );
        expect(authClient.exchange).toHaveBeenLastCalledWith(
          'code-1',
          expected,
          'verifier-1',
        );
      }),
      { ...SEED, numRuns: 60 },
    );
  });

  it('exchanges a code only for the state this browser’s login stored', async () => {
    vi.stubEnv('SITE_URL', 'https://www.tvseri.es');
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1 }),
        fc.option(fc.string(), { nil: undefined }),
        async (stored, given) => {
          authClient.exchange.mockClear();
          fakeCookieStore.reset({
            [LOGIN_COOKIE]: JSON.stringify({
              returnTo: '/',
              state: stored,
              verifier: 'verifier-1',
            }),
          });
          const query = new URLSearchParams({ code: 'code-1' });
          if (given !== undefined) {
            query.set('state', given);
          }
          const res = await callback(
            new NextRequest(`https://www.tvseri.es/api/auth/callback?${query}`),
          );

          expect(lastWrite(LOGIN_COOKIE)?.value).toBe('');
          if (given === stored) {
            expect(authClient.exchange).toHaveBeenCalledOnce();
          } else {
            expect(authClient.exchange).not.toHaveBeenCalled();
            expect(res.headers.get('location')).toBe('/');
          }
        },
      ),
      { ...SEED, numRuns: 100 },
    );
  });

  it('lands on the stored return path, made safe, also after a Google cancel or a failure', async () => {
    vi.stubEnv('SITE_URL', 'https://www.tvseri.es');
    await fc.assert(
      fc.asyncProperty(
        returnToArb,
        fc.constantFrom('signed-in', 'cancelled', 'failed', 'refused'),
        async (returnTo, outcome) => {
          const cancelled = outcome === 'cancelled';
          if (outcome === 'refused') {
            authClient.exchange.mockResolvedValueOnce({
              err: new Error('invalid_grant'),
            });
          }
          fakeCookieStore.reset({
            [LOGIN_COOKIE]: JSON.stringify({
              returnTo,
              state: 'state-1',
              verifier: 'verifier-1',
            }),
          });
          const safe = toSafeReturnTo(returnTo);
          // OpenAuth's error redirect carries no state
          const query = {
            cancelled: '?error=access_denied',
            failed: '?error=server_error',
            refused: '?code=code-1&state=state-1',
            'signed-in': '?code=code-1&state=state-1',
          }[outcome];
          const res = await callback(
            new NextRequest(`https://www.tvseri.es/api/auth/callback${query}`),
          );

          if (cancelled) {
            const restarted = JSON.parse(
              lastWrite(LOGIN_COOKIE)?.value ?? '{}',
            );
            expect(restarted.returnTo).toBe(safe);
          } else if (outcome === 'signed-in') {
            expect(res.headers.get('location')).toBe(safe);
          } else {
            // The error page offers to try again, back to the same path
            expect(res.headers.get('location')).toBe(signInErrorPath(safe));
          }
        },
      ),
      { ...SEED, numRuns: 100 },
    );
  });

  it('sends a signed-in visitor straight back, and ends a gone account’s session before signing in again', async () => {
    vi.stubEnv('SITE_URL', 'https://www.tvseri.es');
    const session = await encryptToken({
      accessToken: 'access-1',
      expiresAt: Math.floor(Date.now() / 1000) + 3600,
      refreshToken: 'refresh-1',
    });
    await fc.assert(
      fc.asyncProperty(
        returnToArb,
        fc.constantFrom('user', 'gone', 'unknown'),
        async (returnTo, kind) => {
          authClient.authorize.mockClear();
          me.checkUser.mockResolvedValue(
            kind === 'user' ? { kind, user: { username: 'juno' } } : { kind },
          );
          const cookies = {
            __tvseries_session: session,
            __tvseries_user: 'juno',
          };
          fakeCookieStore.reset(cookies);

          const res = await login(
            new NextRequest(
              `https://www.tvseri.es/api/auth/login?returnTo=${encodeURIComponent(returnTo)}`,
              {
                headers: {
                  cookie: `__tvseries_session=${session}; __tvseries_user=juno`,
                },
              },
            ),
          );

          expect(me.checkUser).toHaveBeenLastCalledWith('access-1');
          if (kind === 'user') {
            expect(res.status).toBe(303);
            expect(res.headers.get('location')).toBe(toSafeReturnTo(returnTo));
            expect(authClient.authorize).not.toHaveBeenCalled();
          } else {
            expect(res.status).toBe(302);
            expect(authClient.authorize).toHaveBeenCalledOnce();
          }
          // Only a gone account loses its session; an outage keeps it
          const ended = kind === 'gone' ? '' : undefined;
          expect(lastWrite('__tvseries_session')?.value).toBe(ended);
          expect(lastWrite('__tvseries_user')?.value).toBe(ended);
        },
      ),
      { ...SEED, numRuns: 60 },
    );
  });

  it('logs out to the form’s return path, made safe, and ends the session', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.option(returnToArb, { nil: undefined }),
        async (returnTo) => {
          fakeCookieStore.reset({ __tvseries_user: 'juno' });
          const form = new FormData();
          if (returnTo !== undefined) {
            form.set('returnTo', returnTo);
          }

          const res = await logout(
            new NextRequest('https://www.tvseri.es/api/auth/logout', {
              body: form,
              headers: { 'sec-fetch-site': 'same-origin' },
              method: 'POST',
            }),
          );

          expect(res.status).toBe(303);
          expect(res.headers.get('location')).toBe(toSafeReturnTo(returnTo));
          expect(lastWrite('__tvseries_session')?.value).toBe('');
          expect(lastWrite('__tvseries_user')?.value).toBe('');
        },
      ),
      { ...SEED, numRuns: 60 },
    );
  });

  // localhost cookies are shared across ports: a secret-less dev server next
  // to `sst dev` must not fail on, or delete, the session `sst dev` set
  it('sign in and log out on a local server without the secret touch no session cookie (auth-17, auth-18)', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom('development', 'test'),
        fc.constantFrom(undefined, ''),
        fc.option(fc.stringMatching(/^[A-Za-z0-9_.-]{1,40}$/), {
          nil: undefined,
        }),
        async (nodeEnv, secret, session) => {
          vi.stubEnv('NODE_ENV', nodeEnv);
          vi.stubEnv('SECRET_KEY', secret);
          const cookies = {
            ...(session ? { __tvseries_session: session } : {}),
            __tvseries_user: 'juno',
          };
          const cookie = Object.entries(cookies)
            .map(([name, value]) => `${name}=${value}`)
            .join('; ');

          fakeCookieStore.reset(cookies);
          await login(
            new NextRequest('http://localhost:3100/api/auth/login', {
              headers: { cookie },
            }),
          );
          const out = await logout(
            new NextRequest('http://localhost:3100/api/auth/logout', {
              headers: { cookie, 'sec-fetch-site': 'same-origin' },
              method: 'POST',
            }),
          );

          expect(out.status).toBe(303);
          expect(lastWrite('__tvseries_session')).toBeUndefined();
          expect(lastWrite('__tvseries_user')).toBeUndefined();
        },
      ),
      { ...SEED, numRuns: 30 },
    );
  });
});
