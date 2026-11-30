import {
  InvalidAccessTokenError,
  InvalidRefreshTokenError,
} from '@openauthjs/openauth/error';
import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';

import { createRefresher, type RefresherDeps } from './refresh';

type Answer = Awaited<ReturnType<RefresherDeps['refresh']>>;

const SEED = { seed: 20261130 };
const NOW_MS = 1_800_000_000_000;

const issued = (token: string, expiresIn = 3600): Answer => ({
  err: false,
  tokens: {
    access: `access-for-${token}`,
    expiresIn,
    refresh: `next-${token}`,
  },
});

const answerFor = (verdict: string, token: string): Promise<Answer> => {
  if (verdict === 'refreshed') {
    return Promise.resolve(issued(token));
  }
  if (verdict === 'rejected') {
    return Promise.resolve({ err: new InvalidRefreshTokenError() });
  }
  return Promise.reject(new Error('Auth server responded with 503'));
};

const tokenArb = fc.string({ maxLength: 12, minLength: 1 });

describe('createRefresher: single flight per refresh token', () => {
  it('N concurrent calls with one token, in any interleaving, make one auth server call when it gives a verdict', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.scheduler(),
        tokenArb,
        fc.constantFrom('refreshed', 'rejected'),
        fc.integer({ max: 8, min: 2 }),
        async (s, token, verdict, n) => {
          const refresh = vi.fn(
            s.scheduleFunction((t: string) => answerFor(verdict, t)),
          );
          const refresher = createRefresher({ now: () => NOW_MS, refresh });
          // Each call starts at a point the scheduler picks, so some start
          // while the first is in flight and some after it settled.
          const calls = Array.from({ length: n }, () =>
            s.schedule(Promise.resolve()).then(() => refresher(token)),
          );
          const results = await s.waitFor(Promise.all(calls));

          expect(refresh).toHaveBeenCalledOnce();
          expect(new Set(results.map((r) => JSON.stringify(r))).size).toBe(1);
          expect(results[0]?.kind).toBe(verdict);
        },
      ),
      { ...SEED, numRuns: 60 },
    );
  });

  it('never remembers unavailable: calls after it settled ask again', async () => {
    await fc.assert(
      fc.asyncProperty(
        tokenArb,
        fc.integer({ max: 5, min: 1 }),
        async (token, n) => {
          const refresh = vi.fn((t: string) => answerFor('unavailable', t));
          const refresher = createRefresher({ now: () => NOW_MS, refresh });
          for (let i = 0; i < n; i++) {
            await expect(refresher(token)).resolves.toMatchObject({
              kind: 'unavailable',
            });
          }
          expect(refresh).toHaveBeenCalledTimes(n);
        },
      ),
      { ...SEED, numRuns: 30 },
    );
  });

  it('reuses a settled verdict for exactly 30 s, then asks again', async () => {
    await fc.assert(
      fc.asyncProperty(
        tokenArb,
        fc.constantFrom('refreshed', 'rejected'),
        // The edges, which a uniform draw over 120 s would never hit
        fc.oneof(
          fc.constantFrom(0, 29_999, 30_000, 30_001),
          fc.integer({ max: 120_000, min: 0 }),
        ),
        async (token, verdict, laterMs) => {
          const clock = { ms: NOW_MS };
          const refresh = vi.fn((t: string) => answerFor(verdict, t));
          const refresher = createRefresher({ now: () => clock.ms, refresh });

          const first = await refresher(token);
          clock.ms += laterMs;
          const second = await refresher(token);

          const reused = laterMs <= 30_000;
          expect(refresh).toHaveBeenCalledTimes(reused ? 1 : 2);
          expect(second.kind).toBe(first.kind);
          if (reused) {
            expect(second).toBe(first);
          }
        },
      ),
      { ...SEED, numRuns: 60 },
    );
  });

  it('never shares a result between different tokens', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.scheduler(),
        fc.uniqueArray(tokenArb, { maxLength: 5, minLength: 2 }),
        async (s, tokens) => {
          const refresh = vi.fn(
            s.scheduleFunction((t: string) => answerFor('refreshed', t)),
          );
          const refresher = createRefresher({ now: () => NOW_MS, refresh });
          const calls = tokens.map((token) =>
            s.schedule(Promise.resolve()).then(() => refresher(token)),
          );
          const results = await s.waitFor(Promise.all(calls));

          expect(refresh).toHaveBeenCalledTimes(tokens.length);
          results.forEach((result, i) => {
            expect(result).toMatchObject({
              tokens: { accessToken: `access-for-${tokens[i]}` },
            });
          });
        },
      ),
      { ...SEED, numRuns: 40 },
    );
  });

  it('keeps single flight with other tokens in flight, while the map has room', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.scheduler(),
        fc.array(fc.constantFrom('a', 'b', 'c', 'd'), {
          maxLength: 12,
          minLength: 1,
        }),
        async (s, tokens) => {
          const refresh = vi.fn(
            s.scheduleFunction((t: string) => answerFor('refreshed', t)),
          );
          // Room for every distinct token plus the insert that triggers a prune
          const refresher = createRefresher(
            { now: () => NOW_MS, refresh },
            { maxEntries: 5 },
          );
          const calls = tokens.map((token) =>
            s.schedule(Promise.resolve()).then(() => refresher(token)),
          );
          await s.waitFor(Promise.all(calls));

          const asked = refresh.mock.calls.map(([t]) => t).sort();
          expect(asked).toEqual([...new Set(tokens)].sort());
        },
      ),
      { ...SEED, numRuns: 100 },
    );
  });

  // A full map drops its oldest entries. A token asked again after its
  // verdict went stale is the newest entry, so it must not be the one dropped.
  it('drops the oldest entry from a full map, not one just asked again', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ max: 6, min: 3 }),
        fc.constantFrom('refreshed', 'rejected'),
        async (maxEntries, verdict) => {
          const clock = { ms: NOW_MS };
          const refresh = vi.fn((t: string) => answerFor(verdict, t));
          const refresher = createRefresher(
            { now: () => clock.ms, refresh },
            { maxEntries },
          );
          await refresher('t0');
          clock.ms += 31_000;
          // Fresh verdicts for other tokens, while t0's goes stale
          for (let i = 1; i <= maxEntries - 2; i++) {
            await refresher(`t${i}`);
          }
          // t0 again: asked anew, now the newest entry
          await refresher('t0');
          // Fill the map, then one more token makes it drop the oldest
          await refresher('fill');
          await refresher('one-more');
          refresh.mockClear();

          await refresher('t0');
          expect(refresh).not.toHaveBeenCalled();
        },
      ),
      { ...SEED, numRuns: 20 },
    );
  });

  // The bound on memory: a full map keeps the newest maxEntries verdicts
  it('keeps exactly the newest maxEntries verdicts', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ max: 8, min: 2 }),
        fc.integer({ max: 10, min: 1 }),
        async (maxEntries, extra) => {
          const refresh = vi.fn((t: string) => answerFor('refreshed', t));
          const refresher = createRefresher(
            { now: () => NOW_MS, refresh },
            { maxEntries },
          );
          const tokens = Array.from(
            { length: maxEntries + extra },
            (_, i) => `t${i}`,
          );
          for (const token of tokens) {
            await refresher(token);
          }
          refresh.mockClear();

          // A remembered verdict is a lookup, which changes nothing
          for (const token of tokens.slice(-maxEntries).reverse()) {
            await refresher(token);
          }
          expect(refresh).not.toHaveBeenCalled();
          await refresher(tokens.at(-maxEntries - 1) ?? '');
          expect(refresh).toHaveBeenCalledTimes(1);
        },
      ),
      { ...SEED, numRuns: 40 },
    );
  });
});

describe('createRefresher: outcomes (auth-5, auth-21)', () => {
  it('is rejected only for InvalidRefreshTokenError; every other answer is unavailable', async () => {
    const answerArb: fc.Arbitrary<{
      answer: () => Promise<Answer>;
      refused: boolean;
    }> = fc.oneof(
      fc.constant({
        answer: async () => ({ err: new InvalidRefreshTokenError() }),
        refused: true,
      }),
      fc.constant({
        answer: async () => ({ err: new InvalidAccessTokenError() }),
        refused: false,
      }),
      fc.string().map((message) => ({
        answer: () => Promise.reject(new Error(message)),
        refused: false,
      })),
      // Answers with missing or mistyped tokens
      fc
        .record(
          {
            access: fc.oneof(fc.string(), fc.constant(undefined), fc.integer()),
            expiresIn: fc.oneof(
              fc.integer(),
              fc.constant(undefined),
              fc.string(),
            ),
            refresh: fc.oneof(fc.string(), fc.constant(undefined)),
          },
          { requiredKeys: [] },
        )
        .filter(
          (t) =>
            typeof t.access !== 'string' ||
            typeof t.refresh !== 'string' ||
            typeof t.expiresIn !== 'number',
        )
        .map((tokens) => ({
          answer: async () => ({ err: false, tokens }) as unknown as Answer,
          refused: false,
        })),
      fc.constant({
        answer: async () => ({ err: false }) as unknown as Answer,
        refused: false,
      }),
    );

    await fc.assert(
      fc.asyncProperty(answerArb, async ({ answer, refused }) => {
        const refresher = createRefresher({
          now: () => NOW_MS,
          refresh: vi.fn(answer),
        });
        const result = await refresher('refresh-token');
        expect(result.kind).toBe(refused ? 'rejected' : 'unavailable');
      }),
      { ...SEED, numRuns: 100 },
    );
  });

  it('dates the new tokens from the issuer’s expiresIn, never a constant', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ max: 4_000_000_000_000, min: 0 }),
        fc.integer({ max: 400 * 86_400, min: 1 }),
        async (nowMs, expiresIn) => {
          const refresher = createRefresher({
            now: () => nowMs,
            refresh: async () => issued('t', expiresIn),
          });
          const result = await refresher('t');
          // Worked out by hand: whole seconds now, plus the issuer's lifetime
          const nowSeconds = (nowMs - (nowMs % 1000)) / 1000;
          expect(result).toMatchObject({
            kind: 'refreshed',
            tokens: { expiresAt: nowSeconds + expiresIn },
          });
        },
      ),
      { ...SEED, numRuns: 100 },
    );
  });
});
