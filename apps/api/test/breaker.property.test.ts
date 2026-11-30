import fc from 'fast-check';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/utils/logWarn', () => ({ logWarn: () => undefined }));

import {
  breakerFor,
  createBreaker,
  MIN_OPEN_MS,
  SHARED_REFRESH_MS,
  type Ticket,
  type Verdict,
} from '@/lib/upstream/breaker';
import { UpstreamUnavailableError } from '@/lib/upstream/errors';

import { db } from './db';

fc.configureGlobal({ numRuns: 100, seed: 20261130 });

const MAX_OPEN_MS = 5 * 60_000;

/** What `enter()` did: a ticket, or why it failed fast */
const tryEnter = async (enter: () => Promise<Ticket>) => {
  try {
    return { ticket: await enter() } as const;
  } catch (error) {
    if (!(error instanceof UpstreamUnavailableError)) {
      throw error;
    }
    return { error } as const;
  }
};

/** Opens a closed breaker with one 429 (no Retry-After): 10 s */
const openWith429 = async (breaker: ReturnType<typeof createBreaker>) => {
  const { ticket } = await tryEnter(breaker.enter);
  await ticket?.report({ kind: 'rate-limited' });
};

/** The open period from now: the first moment `enter()` gives a ticket again */
const openFor = async (breaker: ReturnType<typeof createBreaker>) => {
  const first = await tryEnter(breaker.enter);
  if (first.ticket) {
    return { ms: 0, probe: first.ticket };
  }
  const ms = first.error.retryAfterSeconds * 1000;
  await vi.advanceTimersByTimeAsync(ms - 1);
  expect((await tryEnter(breaker.enter)).ticket).toBeUndefined();
  await vi.advanceTimersByTimeAsync(1);
  const probe = (await tryEnter(breaker.enter)).ticket;
  expect(probe).toBeDefined();
  return { ms, probe: probe as Ticket };
};

beforeEach(() => {
  vi.useFakeTimers({
    now: Date.UTC(2026, 10, 14, 12),
    toFake: ['setTimeout', 'clearTimeout', 'Date'],
  });
});

describe('the circuit breaker', () => {
  it('half-open lets exactly one probe through; a skipped probe frees the slot', async () => {
    /** How a call made before the open ends, once the breaker is open */
    const lateVerdict = fc.constantFrom<Verdict>(
      { kind: 'failed' },
      { kind: 'rate-limited' },
      { kind: 'rate-limited', retryAfterMs: 120_000 },
      { kind: 'skipped' },
      { kind: 'ok' },
    );
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ max: 8, min: 1 }),
        fc.array(fc.constantFrom('skipped', 'failed', 'ok' as const), {
          maxLength: 4,
          minLength: 1,
        }),
        fc.array(fc.tuple(lateVerdict, fc.boolean()), { maxLength: 4 }),
        async (callers, probeOutcomes, early) => {
          db.reset();
          const breaker = createBreaker('prop-half-open');
          // Calls made while closed, still out when it opens
          const out = await Promise.all(
            early.map(async ([verdict, whileProbing]) => ({
              ticket: (await tryEnter(breaker.enter)).ticket as Ticket,
              verdict,
              whileProbing,
            })),
          );
          await openWith429(breaker);
          // Their verdicts land while it is open: none moves the open period
          for (const call of out.filter((one) => !one.whileProbing)) {
            await call.ticket.report(call.verdict);
          }
          const first = await openFor(breaker);
          expect(first.ms).toBe(MIN_OPEN_MS);
          let { probe } = first;

          for (const [index, outcome] of probeOutcomes.entries()) {
            if (index > 0) {
              ({ probe } = await openFor(breaker));
            }
            // A pre-open call that ends now (even skipped) frees no probe slot
            if (index === 0) {
              for (const call of out.filter((one) => one.whileProbing)) {
                if (call.verdict.kind === 'skipped') {
                  await call.ticket.report(call.verdict);
                }
              }
            }
            // Everyone else fails fast while the probe is out
            const others = await Promise.all(
              Array.from({ length: callers }, () => tryEnter(breaker.enter)),
            );
            expect(others.every((other) => other.error)).toBe(true);
            expect(await breaker.isOpen()).toBe(false);

            await probe.report({ kind: outcome });
            const next = await tryEnter(breaker.enter);
            if (outcome === 'failed') {
              expect(next.error?.message).toContain('circuit open');
              expect(await breaker.isOpen()).toBe(true);
            } else {
              // skipped: back to half-open (this is the next probe); ok: closed
              expect(next.ticket).toBeDefined();
              await next.ticket?.report({ kind: 'skipped' });
            }
            if (outcome === 'ok') {
              return;
            }
          }
        },
      ),
    );
  });

  it('an open lasts within [10 s, 5 min] and doubles per failed probe, or Retry-After', async () => {
    const verdict = fc.oneof(
      fc.constant({ kind: 'failed' as const }),
      fc.record({
        kind: fc.constant('rate-limited' as const),
        // Retry-After in delay-seconds (what openFor can time to the ms)
        retryAfterMs: fc.option(
          fc.integer({ max: 600, min: 0 }).map((seconds) => seconds * 1000),
          { nil: undefined },
        ),
      }),
    );
    await fc.assert(
      fc.asyncProperty(
        fc.array(verdict, { maxLength: 7, minLength: 1 }),
        async (verdicts) => {
          db.reset();
          const breaker = createBreaker('prop-backoff');
          await openWith429(breaker);
          let { ms, probe } = await openFor(breaker);
          // A 429 on a closed breaker without Retry-After: the shortest open
          expect(ms).toBe(MIN_OPEN_MS);
          for (const [index, next] of verdicts.entries()) {
            await probe.report(next);
            ({ ms, probe } = await openFor(breaker));
            // The (index + 2)th open in a row
            const doubling = MIN_OPEN_MS * 2 ** (index + 1);
            const retryAfter =
              next.kind === 'rate-limited' ? (next.retryAfterMs ?? 0) : 0;
            expect(ms).toBeGreaterThanOrEqual(MIN_OPEN_MS);
            expect(ms).toBeLessThanOrEqual(MAX_OPEN_MS);
            expect(ms).toBe(
              Math.min(MAX_OPEN_MS, Math.max(retryAfter, doubling)),
            );
          }
        },
      ),
      { numRuns: 60 },
    );
  });

  it('opens after 5 failures that are at least half the window’s calls', async () => {
    /** A run of calls with its own failure rate, now close together, now apart */
    const calls = fc.integer({ max: 90, min: 10 }).chain((percent) =>
      fc.array(
        fc.record({
          failed: fc.integer({ max: 99, min: 0 }).map((roll) => roll < percent),
          // Quarter seconds, so a call often lands exactly a window after
          // an earlier one (the window is half-open: it has left)
          gapMs: fc.oneof(
            {
              arbitrary: fc.integer({ max: 6, min: 0 }).map((n) => n * 250),
              weight: 4,
            },
            {
              arbitrary: fc.integer({ max: 48, min: 12 }).map((n) => n * 250),
              weight: 1,
            },
          ),
        }),
        { maxLength: 40, minLength: 10, size: 'max' },
      ),
    );
    await fc.assert(
      fc.asyncProperty(calls, async (calls) => {
        db.reset();
        const breaker = createBreaker('prop-window');
        const window: Array<Readonly<{ at: number; failed: boolean }>> = [];
        for (const { failed, gapMs } of calls) {
          await vi.advanceTimersByTimeAsync(gapMs);
          const { ticket } = await tryEnter(breaker.enter);
          expect(ticket).toBeDefined();
          await ticket?.report({ kind: failed ? 'failed' : 'ok' });
          const now = Date.now();
          window.splice(
            0,
            window.length,
            ...window.filter((entry) => now - entry.at < 10_000),
            { at: now, failed },
          );
          const failures = window.filter((entry) => entry.failed).length;
          const opens =
            failed && failures >= 5 && failures >= window.length / 2;
          expect(await breaker.isOpen()).toBe(opens);
          if (opens) {
            return;
          }
        }
      }),
    );
  });

  it('a shared open only ever grows, on this instance and the next', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Mostly a few seconds, so an earlier open often lapses mid-run
        fc.array(
          fc.oneof(
            { arbitrary: fc.integer({ max: 12_000, min: 1000 }), weight: 3 },
            { arbitrary: fc.integer({ max: 600_000, min: 1000 }), weight: 1 },
          ),
          { maxLength: 6, minLength: 1 },
        ),
        async (periods) => {
          db.reset();
          const opener = createBreaker('prop-shared');
          const follower = createBreaker('prop-shared');
          let longest = 0;
          let firstUntil: number | undefined;
          for (const ms of periods) {
            const until = Date.now() + ms;
            longest = Math.max(longest, until);
            firstUntil ??= until;
            await opener.openUntil(until, 'test');
            await vi.advanceTimersByTimeAsync(SHARED_REFRESH_MS);
            // The first open is written (nothing was live): another instance
            // that never failed itself sees it, to the second it was stored
            if (Date.now() < firstUntil - 1000) {
              expect(await follower.isOpen()).toBe(true);
            }
            const own = await tryEnter(opener.enter);
            // A later, shorter open never shortens it
            expect(own.ticket === undefined).toBe(Date.now() < longest);
            await own.ticket?.report({ kind: 'skipped' });
            // Another instance follows the shared item, never past it
            const other = await tryEnter(follower.enter);
            if (other.error) {
              expect(own.ticket).toBeUndefined();
            }
            await other.ticket?.report({ kind: 'skipped' });
          }
        },
      ),
      { numRuns: 60 },
    );
  });

  it('a 429 from a call made before the open, landing while a probe is out, keeps it open, shared write or not', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.boolean(),
        fc.integer({ max: 9000, min: 0 }),
        async (tableWritable, laterMs) => {
          db.reset();
          const send = db.send.bind(db);
          // An unwritable table: the shared open item can't be written
          const spy = vi
            .spyOn(db, 'send')
            .mockImplementation(async (command) => {
              if (
                !tableWritable &&
                command.constructor.name === 'PutItemCommand'
              ) {
                throw new Error('throttled');
              }
              return send(command);
            });
          try {
            const breaker = createBreaker('prop-late-429');
            // A call made while closed, still out
            const early = (await tryEnter(breaker.enter)).ticket as Ticket;
            await openWith429(breaker);
            const { probe } = await openFor(breaker);
            // Its 429 lands while the probe is out; then the probe answers
            await early.report({ kind: 'rate-limited' });
            await probe.report({ kind: 'ok' });
            await vi.advanceTimersByTimeAsync(laterMs);
            // The 429's open (20 s: the second in a row) still holds: the
            // instance keeps the open it meant to share whether or not the
            // write landed, so the probe's close is not observable
            const next = await tryEnter(breaker.enter);
            expect(next.error?.message).toContain('circuit open');
            expect(await breaker.isOpen()).toBe(true);
          } finally {
            spy.mockRestore();
          }
        },
      ),
      { numRuns: 30 },
    );
  });
});

describe('breakerFor', () => {
  it('takes its options on the first call per source only', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ max: 120_000, min: 10_000 }),
        fc.integer({ max: 120_000, min: 10_000 }),
        async (first, second) => {
          const source = `prop-options-${first}-${second}`;
          const breaker = breakerFor(source, { failureWindowMs: first });
          expect(breakerFor(source, { failureWindowMs: second })).toBe(breaker);
          expect(breakerFor(source)).toBe(breaker);
        },
      ),
      { numRuns: 20 },
    );
  });

  it("Wikidata's serial timeouts add up to an open within its window", async () => {
    // The Wikidata client registers its breaker (8 s attempts, 60 s window)
    await import('@/lib/wikidata');
    const breaker = breakerFor('wikidata', { failureWindowMs: 1 });
    breaker.reset();
    db.reset();
    for (let call = 0; call < 5; call++) {
      const { ticket } = await tryEnter(breaker.enter);
      expect(ticket).toBeDefined();
      // One hanging person after another: each times out after 8 s
      await vi.advanceTimersByTimeAsync(8000);
      await ticket?.report({ kind: 'failed' });
    }
    expect(await breaker.isOpen()).toBe(true);
  });
});
