import fc from 'fast-check';
import { after } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SESSION_COOKIE_OPTIONS } from './cookies';
import { decryptToken, encryptToken } from './crypto';
import { createSession, deleteSession } from './sessionCookies';
import { fakeCookieStore, lastWrite } from './testing/fakeCookieStore';
import { tokensArb } from './testing/sessionArbitraries';

vi.mock('next/headers', async () => {
  const { fakeCookieStore } = await import('./testing/fakeCookieStore');
  return { cookies: async () => fakeCookieStore };
});
vi.mock('next/server', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/server')>()),
  after: vi.fn(),
}));

const SEED = { seed: 20261130 };
const SESSION = '__tvseries_session';
const DISPLAY = '__tvseries_user';

const displayArb = fc.option(fc.stringMatching(/^[a-z0-9_-]{1,12}$/), {
  nil: undefined,
});

describe('session and display cookies: properties (auth-17)', () => {
  beforeEach(() => {
    vi.stubEnv('SECRET_KEY', 'test-secret');
    vi.mocked(after).mockClear();
  });

  it('createSession writes the session and drops any display cookie left over', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string(),
        fc.string(),
        fc.integer({ max: 400 * 86_400, min: 1 }),
        displayArb,
        async (access, refresh, expiresIn, display) => {
          fakeCookieStore.reset(display ? { [DISPLAY]: display } : {});

          await createSession({ access, expiresIn, refresh });

          await expect(
            decryptToken(lastWrite(SESSION)?.value ?? ''),
          ).resolves.toMatchObject({
            accessToken: access,
            refreshToken: refresh,
          });
          // httpOnly, secure in production, a year: never a bare cookie
          expect(lastWrite(SESSION)?.options).toEqual(SESSION_COOKIE_OPTIONS);
          expect(lastWrite(DISPLAY)?.value).toBe('');
          expect(fakeCookieStore.get(DISPLAY)).toBeUndefined();
        },
      ),
      { ...SEED, numRuns: 100 },
    );
  });

  it('deleteSession deletes both cookies, whatever the session cookie holds, and revokes only a readable one', async () => {
    const sessionArb = fc.oneof(
      tokensArb.map((tokens) => ({ readable: true, tokens })),
      fc
        .string({ minLength: 1 })
        .map((garbage) => ({ garbage, readable: false })),
      fc.constant({ readable: false }),
    );
    await fc.assert(
      fc.asyncProperty(sessionArb, displayArb, async (session, display) => {
        vi.mocked(after).mockClear();
        const cookie =
          'tokens' in session
            ? await encryptToken(session.tokens)
            : 'garbage' in session
              ? session.garbage
              : undefined;
        fakeCookieStore.reset({
          ...(cookie ? { [SESSION]: cookie } : {}),
          ...(display ? { [DISPLAY]: display } : {}),
        });

        await deleteSession();

        expect(lastWrite(SESSION)?.value).toBe('');
        expect(lastWrite(DISPLAY)?.value).toBe('');
        expect(vi.mocked(after).mock.calls.length).toBe(
          session.readable ? 1 : 0,
        );

        // (auth-35) after the response: this session's refresh token, to the
        // auth server's /revoke, on a timeout
        const revoke = vi.mocked(after).mock.calls[0]?.[0];
        if ('tokens' in session && typeof revoke === 'function') {
          vi.stubEnv('AUTH_URL', 'https://auth.tvseri.es');
          const fetchMock = vi.fn(async () => new Response(null));
          vi.stubGlobal('fetch', fetchMock);
          await revoke();
          expect(fetchMock).toHaveBeenCalledOnce();
          const [url, init] = fetchMock.mock.calls[0] as unknown as [
            string,
            RequestInit,
          ];
          expect(url).toBe('https://auth.tvseri.es/revoke');
          expect(String(init.body)).toBe(
            String(new URLSearchParams({ token: session.tokens.refreshToken })),
          );
          expect(init.signal).toBeInstanceOf(AbortSignal);
        }
      }),
      { ...SEED, numRuns: 100 },
    );
  });
});
