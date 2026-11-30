import fc from 'fast-check';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { runWithDeadline } from '@/lib/deadline';
import { atLowPriority, createBudget } from '@/lib/upstream/budget';
import { UpstreamUnavailableError } from '@/lib/upstream/errors';

fc.configureGlobal({ numRuns: 150, seed: 20261130 });

/** One caller: when it asks, at which priority, how long it holds the slot */
type Call = Readonly<{
  atMs: number;
  low: boolean;
  holdMs: number;
  /** After this long no call may start (a read's start deadline) */
  startWithinMs: number | undefined;
  releasesTwice: boolean;
}>;

const call: fc.Arbitrary<Call> = fc.record({
  atMs: fc.integer({ max: 3000, min: 0 }),
  holdMs: fc.integer({ max: 1500, min: 0 }),
  low: fc.boolean(),
  releasesTwice: fc.boolean(),
  startWithinMs: fc.option(fc.integer({ max: 2500, min: 0 }), {
    nil: undefined,
  }),
});

const config = fc.record({
  concurrency: fc.integer({ max: 8, min: 1 }),
  perSecond: fc.integer({ max: 15, min: 1 }),
});

beforeEach(() => {
  vi.useFakeTimers({
    now: Date.UTC(2026, 10, 14, 12),
    toFake: ['setTimeout', 'clearTimeout', 'Date'],
  });
});

describe('the per-instance budget', () => {
  it('keeps concurrency, rate, priority and deadlines under any schedule', async () => {
    await fc.assert(
      fc.asyncProperty(
        config,
        fc.array(call, { maxLength: 30, minLength: 1, size: 'max' }),
        async ({ concurrency, perSecond }, calls) => {
          const budget = createBudget('tmdb', () => ({
            concurrency,
            perSecond,
          }));
          const t0 = Date.now();
          let active = 0;
          const starts: number[] = [];
          const waiting = new Set<Call>();
          let settled = 0;
          // Assertions in the callbacks are collected and rethrown at the end
          const violations: unknown[] = [];
          const check = (assertion: () => void) => {
            try {
              assertion();
            } catch (error) {
              violations.push(error);
            }
          };

          for (const caller of calls) {
            setTimeout(() => {
              const deadline =
                caller.startWithinMs === undefined
                  ? Number.POSITIVE_INFINITY
                  : Date.now() + caller.startWithinMs;
              const ask = () => budget.acquire();
              const withDeadline = () =>
                caller.startWithinMs === undefined
                  ? ask()
                  : runWithDeadline(60_000, ask, caller.startWithinMs);
              waiting.add(caller);
              (caller.low ? atLowPriority(withDeadline) : withDeadline()).then(
                (release) => {
                  const now = Date.now();
                  waiting.delete(caller);
                  check(() => {
                    // Started before its deadline
                    expect(now).toBeLessThan(deadline);
                    // A waiting call a reader waits on always goes first
                    if (caller.low) {
                      expect(
                        [...waiting].filter((other) => !other.low),
                      ).toEqual([]);
                    }
                    const share = caller.low ? 0.5 : 1;
                    expect(active).toBeLessThan(
                      Math.max(1, Math.floor(concurrency * share)),
                    );
                    const lastSecond = starts.filter((at) => now - at < 1000);
                    expect(lastSecond.length).toBeLessThan(
                      Math.max(1, Math.floor(perSecond * share)),
                    );
                  });
                  active++;
                  starts.push(now);
                  setTimeout(() => {
                    active--;
                    release();
                    if (caller.releasesTwice) {
                      release();
                    }
                    settled++;
                  }, caller.holdMs);
                },
                (error: unknown) => {
                  waiting.delete(caller);
                  check(() => {
                    // Only a call past its start deadline is turned away, and
                    // at that deadline: it never waits on a slot past it
                    expect(error).toBeInstanceOf(UpstreamUnavailableError);
                    expect(Date.now()).toBe(deadline);
                  });
                  settled++;
                },
              );
            }, caller.atMs);
          }

          await vi.advanceTimersByTimeAsync(120_000);
          budget.reset();
          if (violations.length > 0) {
            throw violations[0];
          }
          // Nobody is left waiting or holding a slot
          expect(settled).toBe(calls.length);
          expect(active).toBe(0);
          expect(Date.now() - t0).toBe(120_000);
        },
      ),
    );
  });

  it('starts a waiting call as soon as the rate allows it', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ max: 15, min: 1 }),
        fc.integer({ max: 40, min: 1 }),
        async (perSecond, callers) => {
          // Concurrency is never the limit here: each call gives its slot back at once
          const budget = createBudget('tmdb', () => ({
            concurrency: callers,
            perSecond,
          }));
          const t0 = Date.now();
          const startedAt: number[] = [];
          for (let index = 0; index < callers; index++) {
            void budget.acquire().then((release) => {
              startedAt.push(Date.now() - t0);
              release();
            });
          }
          await vi.advanceTimersByTimeAsync(60_000);
          budget.reset();
          // Waves of perSecond, each a second after the one before
          expect(startedAt).toEqual(
            Array.from(
              { length: callers },
              (_, index) => Math.floor(index / perSecond) * 1000,
            ),
          );
        },
      ),
      { numRuns: 60 },
    );
  });
});
