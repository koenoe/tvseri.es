import fc from 'fast-check';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  MIN_RETRY_BUDGET,
  UPSTREAM_ATTEMPT_TIMEOUT,
  UPSTREAM_RETRY_DELAY,
} from '@/constants';
import { runWithDeadline } from '@/lib/deadline';
import { createInstrumentedFetch } from '@/lib/metrics/instrumented-fetch';
import type { Breaker, Verdict } from '@/lib/upstream/breaker';
import type { Budget } from '@/lib/upstream/budget';
import { UpstreamUnavailableError } from '@/lib/upstream/errors';

fc.configureGlobal({ numRuns: 200, seed: 20261130 });

/** How one attempt goes */
type Attempt =
  | Readonly<{ kind: 'status'; status: 200 | 400 | 404 | 429 | 500 | 503 }>
  | Readonly<{ kind: 'network' | 'timeout' }>
  /** The breaker is open, or no budget slot came in time */
  | Readonly<{ kind: 'breaker-open' | 'no-slot' }>;

const attempt: fc.Arbitrary<Attempt> = fc.oneof(
  fc.record({
    kind: fc.constant('status' as const),
    status: fc.constantFrom(200, 400, 404, 429, 500, 503 as const),
  }),
  fc.record({
    kind: fc.constantFrom(
      'network',
      'timeout',
      'breaker-open',
      'no-slot' as const,
    ),
  }),
);

const isRetryable = (step: Attempt) =>
  step.kind === 'network' ||
  step.kind === 'timeout' ||
  (step.kind === 'status' && step.status >= 500);

beforeEach(() => {
  vi.useFakeTimers({
    now: Date.UTC(2026, 10, 14, 12),
    toFake: ['setTimeout', 'clearTimeout', 'Date'],
  });
});

describe('the upstream call policy', () => {
  it('retries only a 5xx, a timeout or a network error, once, while the deadline allows, and reports every ticket once', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.tuple(attempt, attempt),
        fc.constantFrom(0, 1 as const),
        fc.option(
          fc.oneof(
            fc.integer({ max: 9000, min: 0 }),
            // Where a retry just fits, or just doesn't: after an answer, and
            // after a timed-out first attempt
            fc.constantFrom(
              MIN_RETRY_BUDGET + UPSTREAM_RETRY_DELAY - 1,
              MIN_RETRY_BUDGET + UPSTREAM_RETRY_DELAY,
              UPSTREAM_ATTEMPT_TIMEOUT +
                MIN_RETRY_BUDGET +
                UPSTREAM_RETRY_DELAY -
                1,
              UPSTREAM_ATTEMPT_TIMEOUT +
                MIN_RETRY_BUDGET +
                UPSTREAM_RETRY_DELAY,
            ),
          ),
          { nil: undefined },
        ),
        async (steps, retries, deadlineMs) => {
          const started = Date.now();
          let attemptIndex = 0;
          const fetched: Array<Readonly<{ at: number; abortedAt?: number }>> =
            [];
          const reports: Verdict[][] = [];
          let acquired = 0;
          let released = 0;

          const current = () => steps[Math.min(attemptIndex, 1)] as Attempt;
          const breaker: Breaker = {
            enter: async () => {
              if (current().kind === 'breaker-open') {
                attemptIndex++;
                throw new UpstreamUnavailableError('test', 10, 'circuit open');
              }
              const mine: Verdict[] = [];
              reports.push(mine);
              return {
                report: async (verdict) => {
                  mine.push(verdict);
                },
              };
            },
            isOpen: async () => false,
            openUntil: async () => undefined,
            reset: () => undefined,
          };
          const budget: Budget = {
            acquire: async () => {
              if (current().kind === 'no-slot') {
                attemptIndex++;
                throw new UpstreamUnavailableError(
                  'test',
                  1,
                  'no budget slot in time',
                );
              }
              acquired++;
              let done = false;
              return () => {
                if (!done) {
                  done = true;
                  released++;
                }
              };
            },
            reset: () => undefined,
          };
          vi.stubGlobal(
            'fetch',
            (input: Request | string, init?: RequestInit) => {
              const step = current();
              attemptIndex++;
              const record: { at: number; abortedAt?: number } = {
                at: Date.now(),
              };
              fetched.push(record);
              const signal =
                init?.signal ??
                (input instanceof Request ? input.signal : undefined);
              if (step.kind === 'network') {
                return Promise.reject(new TypeError('fetch failed'));
              }
              if (step.kind === 'timeout') {
                return new Promise((_, reject) => {
                  signal?.addEventListener('abort', () => {
                    record.abortedAt = Date.now();
                    reject(signal.reason);
                  });
                });
              }
              const status = step.kind === 'status' ? step.status : 200;
              return Promise.resolve(
                new Response(JSON.stringify({ ok: status }), {
                  headers: { 'content-type': 'application/json' },
                  status,
                }),
              );
            },
          );

          const call = createInstrumentedFetch(
            'test',
            { baseURL: 'https://upstream.test' },
            { breaker, budget, retries },
          );
          const run = () => call('/thing');
          const pending = (
            deadlineMs === undefined ? run() : runWithDeadline(deadlineMs, run)
          ).then(
            (result) => ({ result }),
            (error: unknown) => ({ error }),
          );
          await vi.advanceTimersByTimeAsync(30_000);
          const outcome = await pending;

          // How many attempts there should be
          const [first, second] = steps;
          const firstEnds =
            started + (first.kind === 'timeout' ? UPSTREAM_ATTEMPT_TIMEOUT : 0);
          const leftAtRetry =
            deadlineMs === undefined
              ? Number.POSITIVE_INFINITY
              : started + deadlineMs - firstEnds;
          const retried =
            retries === 1 &&
            isRetryable(first) &&
            leftAtRetry - UPSTREAM_RETRY_DELAY >= MIN_RETRY_BUDGET;
          const expectedSteps = retried ? [first, second] : [first];
          expect(attemptIndex).toBe(expectedSteps.length);
          expect(attemptIndex).toBeLessThanOrEqual(retries + 1);

          // Every ticket gets one report, as the attempt went
          const tickets = expectedSteps.filter(
            (step) => step.kind !== 'breaker-open',
          );
          expect(
            reports.map((verdicts) => verdicts.map((v) => v.kind)),
          ).toEqual(
            tickets.map((step) => [
              step.kind === 'no-slot'
                ? 'skipped'
                : step.kind === 'status' && step.status === 429
                  ? 'rate-limited'
                  : isRetryable(step)
                    ? 'failed'
                    : 'ok',
            ]),
          );
          // Every slot taken is given back
          expect(released).toBe(acquired);

          // A retry waits no longer than the deadline leaves
          const retry = fetched[1];
          if (retried && second.kind === 'timeout' && retry) {
            const left =
              started + (deadlineMs ?? Number.POSITIVE_INFINITY) - retry.at;
            expect((retry.abortedAt ?? 0) - retry.at).toBe(
              Math.min(UPSTREAM_ATTEMPT_TIMEOUT, Math.max(0, left)),
            );
          }

          // The last attempt decides the outcome
          const last = expectedSteps.at(-1) as Attempt;
          const unavailable =
            last.kind === 'breaker-open' ||
            last.kind === 'no-slot' ||
            (last.kind === 'status' && last.status === 429);
          if (unavailable) {
            expect('error' in outcome && outcome.error).toBeInstanceOf(
              UpstreamUnavailableError,
            );
          } else if (last.kind === 'network' || last.kind === 'timeout') {
            expect('error' in outcome).toBe(true);
          } else {
            expect('result' in outcome && outcome.result.error?.status).toBe(
              last.kind === 'status' && last.status !== 200
                ? last.status
                : undefined,
            );
          }
        },
      ),
    );
  });
});
