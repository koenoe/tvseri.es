import fc from 'fast-check';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { consumeLogin, LOGIN_CALLBACK_PATH, startLogin } from './login';
import { toSafeReturnTo } from './returnTo';

/** A cookie store that records how each cookie was deleted */
const store = vi.hoisted(() => {
  const jar = new Map<string, string>();
  return {
    delete: vi.fn((options: string | { name: string; path?: string }) => {
      jar.delete(typeof options === 'string' ? options : options.name);
    }),
    get: vi.fn((name: string) => {
      const value = jar.get(name);
      return value === undefined ? undefined : { name, value };
    }),
    jar,
    set: vi.fn(
      (
        name: string,
        value: string,
        _options?: Readonly<Record<string, unknown>>,
      ) => {
        jar.set(name, value);
      },
    ),
  };
});
vi.mock('next/headers', () => ({ cookies: async () => store }));

const authClient = vi.hoisted(() => ({ authorize: vi.fn() }));
vi.mock('./client', () => ({ getAuthClient: () => authClient }));

const SEED = { seed: 20261130 };
const LOGIN_COOKIE = '__tvseries_login';

const loginStateArb = fc.record(
  {
    returnTo: fc.oneof(
      fc.constantFrom('/u/juno', '//evil.com', '/\\evil.com', 'https://x'),
      fc.anything(),
    ),
    startedAt: fc.oneof(fc.integer(), fc.string(), fc.constant(null)),
    state: fc.oneof(fc.constantFrom('state-1', ''), fc.string(), fc.integer()),
    verifier: fc.oneof(
      fc.constantFrom('verifier-1', ''),
      fc.string(),
      fc.nat(),
    ),
  },
  { requiredKeys: [] },
);

/** The login cookie as the browser sends it back: ours, garbage or none */
const cookieArb: fc.Arbitrary<
  Readonly<{ login: Readonly<Record<string, unknown>>; value?: string }>
> = fc.oneof(
  loginStateArb.map((login) => ({ login, value: JSON.stringify(login) })),
  fc.string().map((value) => ({ login: {}, value })),
  fc.constant({ login: {}, value: undefined }),
);

describe('consumeLogin: properties (auth-23)', () => {
  beforeEach(() => {
    store.jar.clear();
    store.delete.mockClear();
  });

  it('always deletes the login cookie on its own path, and verifies only a matching state with a verifier', async () => {
    await fc.assert(
      fc.asyncProperty(
        cookieArb,
        fc.boolean(),
        fc.option(fc.string(), { nil: null }),
        async ({ login, value }, sameState, otherState) => {
          store.jar.clear();
          store.delete.mockClear();
          if (value !== undefined) {
            store.jar.set(LOGIN_COOKIE, value);
          }
          const stored: Record<string, unknown> = (() => {
            try {
              const parsed: unknown = JSON.parse(value ?? '');
              return typeof parsed === 'object' && parsed !== null
                ? (parsed as Record<string, unknown>)
                : {};
            } catch {
              return {};
            }
          })();
          const state =
            sameState && typeof login.state === 'string'
              ? login.state
              : otherState;

          const consumed = await consumeLogin(state);

          expect(store.delete).toHaveBeenCalledWith({
            name: LOGIN_COOKIE,
            path: LOGIN_CALLBACK_PATH,
          });
          expect(consumed.returnTo).toBe(toSafeReturnTo(stored.returnTo));
          const matches =
            !!state &&
            typeof stored.state === 'string' &&
            stored.state === state &&
            typeof stored.verifier === 'string' &&
            stored.verifier !== '';
          expect(consumed.verified !== null).toBe(matches);
          if (consumed.verified) {
            expect(consumed.verified.verifier).toBe(stored.verifier);
            expect(consumed.verified.startedAt).toBe(
              typeof stored.startedAt === 'number' ? stored.startedAt : null,
            );
          }
        },
      ),
      { ...SEED, numRuns: 300 },
    );
  });
});

describe('startLogin: properties (auth-23)', () => {
  it('asks for the callback on the given origin and remembers a safe return path', async () => {
    authClient.authorize.mockResolvedValue({
      challenge: { state: 'state-1', verifier: 'verifier-1' },
      url: 'https://auth.tvseri.es/authorize?client_id=website',
    });
    expect(LOGIN_CALLBACK_PATH).toBe('/api/auth/callback');

    await fc.assert(
      fc.asyncProperty(
        fc
          .tuple(fc.constantFrom('https://', 'http://'), fc.domain())
          .map(([scheme, host]) => `${scheme}${host}`),
        fc.oneof(fc.webPath(), fc.anything()),
        async (origin, returnTo) => {
          store.set.mockClear();
          await startLogin(origin, returnTo);

          expect(authClient.authorize).toHaveBeenLastCalledWith(
            `${origin}/api/auth/callback`,
            'code',
            { pkce: true },
          );
          const [name, value, options] = store.set.mock.lastCall ?? [];
          expect(name).toBe(LOGIN_COOKIE);
          expect(JSON.parse(String(value))).toMatchObject({
            returnTo: toSafeReturnTo(returnTo),
            state: 'state-1',
            verifier: 'verifier-1',
          });
          expect(options).toMatchObject({
            httpOnly: true,
            path: LOGIN_CALLBACK_PATH,
          });
        },
      ),
      { ...SEED, numRuns: 100 },
    );
  });
});
