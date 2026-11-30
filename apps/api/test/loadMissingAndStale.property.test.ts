import fc from 'fast-check';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { loadMissingAndStale } from '@/lib/db/cache/loadMissingAndStale';
import { runWithDeadline } from '@/lib/deadline';

fc.configureGlobal({ numRuns: 100, seed: 20261130 });

/** The request's whole refresh wait (lib/deadline.ts) */
const REFRESH_WAIT_MS = 300;

/** One key: how long its load takes, and what it gives */
type Item = Readonly<{
  id: number;
  ms: number;
  outcome: 'value' | 'left-out' | 'throws';
}>;

const item = (id: number, outcomes: ReadonlyArray<Item['outcome']>) =>
  fc.record({
    id: fc.constant(id),
    ms: fc.integer({ max: 600, min: 0 }),
    outcome: fc.constantFrom(...outcomes),
  });

/** Missing keys (their loads keep the contract: a value or undefined) and stale keys (may throw) */
const keys = fc
  .tuple(fc.nat(5), fc.nat(5))
  .chain(([missing, stale]) =>
    fc.tuple(
      fc.tuple(
        ...Array.from({ length: missing }, (_, index) =>
          item(index, ['value', 'left-out']),
        ),
      ),
      fc.tuple(
        ...Array.from({ length: stale }, (_, index) =>
          item(100 + index, ['value', 'left-out', 'throws']),
        ),
      ),
    ),
  );

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
});

describe('loadMissingAndStale', () => {
  it('answers every missing value, refreshes stale ones within the wait, and never fails on a refresh', async () => {
    await fc.assert(
      fc.asyncProperty(
        keys,
        fc.integer({ max: 300, min: 0 }),
        async ([missing, stale], spent) => {
          const stored: number[][] = [];
          const load = (key: Item) =>
            new Promise<number | undefined>((resolve, reject) => {
              setTimeout(() => {
                if (key.outcome === 'throws') {
                  reject(new Error('TMDB down'));
                } else {
                  resolve(key.outcome === 'value' ? key.id : undefined);
                }
              }, key.ms);
            });

          // A request that has already spent `spent` ms of its refresh wait
          const started = Date.now();
          const answer = runWithDeadline(10_000, async () => {
            await new Promise((resolve) => setTimeout(resolve, spent));
            return loadMissingAndStale<Item, number>({
              load,
              missing,
              stale,
              store: async (loaded) => {
                stored.push([...loaded]);
              },
            });
          });
          let settledAt: number | undefined;
          answer
            .then(() => {
              settledAt = Date.now();
            })
            .catch(() => undefined);
          await vi.advanceTimersByTimeAsync(5000);
          const values = await answer;

          const missingValues = missing
            .filter((key) => key.outcome === 'value')
            .map((key) => key.id);
          const lastMissing = Math.max(0, ...missing.map((key) => key.ms));
          const staleFails = stale.some((key) => key.outcome === 'throws');
          const lastStale = Math.max(0, ...stale.map((key) => key.ms));
          const waitLeft = Math.max(0, REFRESH_WAIT_MS - spent);
          // A refresh ending on the wait's last tick could go either way
          fc.pre(lastStale !== waitLeft);
          const refreshedInTime = !staleFails && lastStale < waitLeft;
          const staleValues = stale
            .filter((key) => key.outcome === 'value')
            .map((key) => key.id);

          expect([...values].sort((a, b) => a - b)).toEqual(
            [...missingValues, ...(refreshedInTime ? staleValues : [])].sort(
              (a, b) => a - b,
            ),
          );
          // Waits for the missing, and for a refresh only what is left of the
          // wait (a timer waits at least 1 ms, in Node as here)
          expect((settledAt ?? 0) - started - spent).toBeLessThanOrEqual(
            Math.max(lastMissing, waitLeft, 1),
          );
          // Both batches stored (a stale batch only when none of it failed);
          // an empty batch has nothing to store
          if (missingValues.length > 0) {
            expect(stored).toContainEqual(missingValues);
          }
          if (!staleFails && staleValues.length > 0) {
            expect(stored).toContainEqual(staleValues);
          }
        },
      ),
    );
  });
});
