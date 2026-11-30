import fc from 'fast-check';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { decryptToken, encryptToken, type TokenPayload } from './crypto';
import type { RefreshResult } from './refresh';
import { resolveSession, toTokenPayload } from './session';

const SEED = 20261130;

const tokensArb: fc.Arbitrary<TokenPayload> = fc.record({
  accessToken: fc.string(),
  expiresAt: fc.integer({ max: 4_000_000_000, min: 0 }),
  refreshToken: fc.string(),
});

const refreshResultArb: fc.Arbitrary<RefreshResult> = fc.oneof(
  tokensArb.map((tokens) => ({ kind: 'refreshed' as const, tokens })),
  fc.constant({ kind: 'rejected' as const }),
  fc.string().map((message) => ({
    error: new Error(message),
    kind: 'unavailable' as const,
  })),
);

/**
 * A clock reading and a cookie that expires `expiresIn` whole seconds after
 * it: mostly near the refresh threshold and expiry, where the rules change.
 */
const clockArb = fc.record({
  expiresIn: fc.oneof(
    fc.constantFrom(-1, 0, 1, 59, 60, 61),
    fc.integer({ max: 70, min: -10 }),
    fc.integer({ max: 1_000_000, min: -1_000_000 }),
  ),
  // Milliseconds past the whole second must not move the line
  millis: fc.integer({ max: 999, min: 0 }),
  nowSeconds: fc.integer({ max: 3_000_000_000, min: 1_000_000_000 }),
});

const modeArb = fc.constantFrom('read-only', 'refresh') as fc.Arbitrary<
  'read-only' | 'refresh'
>;
const contextArb = fc.constantFrom(
  'Proxy',
  'RouteHandler',
  'RSC',
) as fc.Arbitrary<'Proxy' | 'RouteHandler' | 'RSC'>;

describe('resolveSession: properties', () => {
  beforeEach(() => {
    vi.stubEnv('SECRET_KEY', 'test-secret');
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
  });

  it('follows the clock and the mode: only refresh mode near expiry asks the auth server (auth-4, auth-5)', async () => {
    await fc.assert(
      fc.asyncProperty(
        clockArb,
        modeArb,
        contextArb,
        refreshResultArb,
        fc.string(),
        fc.string(),
        async (clock, mode, context, answer, accessToken, refreshToken) => {
          const { expiresIn, millis, nowSeconds } = clock;
          const tokens = {
            accessToken,
            expiresAt: nowSeconds + expiresIn,
            refreshToken,
          };
          const refresh = vi.fn(async () => answer);
          const state = await resolveSession(
            await encryptToken(tokens),
            { context, mode },
            { now: () => nowSeconds * 1000 + millis, refresh },
          );

          if (expiresIn > 60) {
            expect(state).toEqual({ status: 'valid', tokens });
            expect(refresh).not.toHaveBeenCalled();
            return;
          }
          if (mode === 'read-only') {
            expect(refresh).not.toHaveBeenCalled();
            expect(state).toEqual(
              expiresIn > 0 ? { status: 'valid', tokens } : { status: 'stale' },
            );
            return;
          }

          expect(refresh).toHaveBeenCalledExactlyOnceWith(refreshToken);
          if (answer.kind === 'refreshed') {
            expect(state).toMatchObject({
              status: 'refreshed',
              tokens: answer.tokens,
            });
            // The cookie the proxy writes holds exactly the new tokens (auth-6)
            const cookie = state.status === 'refreshed' ? state.cookie : '';
            await expect(decryptToken(cookie)).resolves.toEqual(answer.tokens);
          } else if (answer.kind === 'rejected') {
            expect(state).toEqual({ status: 'invalid' });
          } else {
            // No verdict: the session is kept, usable while its token is
            expect(state).toEqual(
              expiresIn > 0 ? { status: 'valid', tokens } : { status: 'stale' },
            );
          }
        },
      ),
      { numRuns: 300, seed: SEED },
    );
  });

  it('is invalid for a cookie it cannot read, in any mode, and never refreshes it (auth-5)', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1 }),
        modeArb,
        contextArb,
        async (cookie, mode, context) => {
          const refresh = vi.fn();
          const state = await resolveSession(
            cookie,
            { context, mode },
            { now: Date.now, refresh },
          );
          expect(state).toEqual({ status: 'invalid' });
          expect(refresh).not.toHaveBeenCalled();
        },
      ),
      { numRuns: 100, seed: SEED },
    );
  });

  it('is none without a cookie (auth-4)', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(undefined, ''),
        modeArb,
        contextArb,
        async (cookie, mode, context) => {
          const refresh = vi.fn();
          await expect(
            resolveSession(
              cookie,
              { context, mode },
              { now: Date.now, refresh },
            ),
          ).resolves.toEqual({ status: 'none' });
          expect(refresh).not.toHaveBeenCalled();
        },
      ),
      { numRuns: 12, seed: SEED },
    );
  });
});

describe('toTokenPayload: properties (auth-21)', () => {
  it('dates the cookie from the issuer’s expiresIn, never a constant', () => {
    fc.assert(
      fc.property(
        fc.string(),
        fc.string(),
        fc.integer({ max: 400 * 86_400, min: 1 }),
        fc.integer({ max: 3_000_000_000, min: 0 }),
        fc.integer({ max: 999, min: 0 }),
        (access, refresh, expiresIn, nowSeconds, millis) => {
          expect(
            toTokenPayload(
              { access, expiresIn, refresh },
              nowSeconds * 1000 + millis,
            ),
          ).toEqual({
            accessToken: access,
            expiresAt: nowSeconds + expiresIn,
            refreshToken: refresh,
          });
        },
      ),
      { numRuns: 200, seed: SEED },
    );
  });
});
