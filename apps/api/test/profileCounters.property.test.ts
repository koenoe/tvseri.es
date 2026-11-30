import {
  WATCH_SOURCES,
  type WatchSource,
  type WatchSourceCounts,
} from '@tvseri.es/schemas';
import fc from 'fast-check';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { addToCounter, getCounter, setCounter } from '@/lib/db/cache';
import { getWatchedBySeries } from '@/lib/db/watched';
import {
  applyWatchedCounterDeltas,
  getAllTimeSourceCounts,
  getAllTimeWatchedCount,
  getAllTimeWatchedRuntime,
  healWatchedCounters,
  profileCounterCacheKeys,
  readWatchedCounters,
} from '@/lib/profileCounters';
import { db } from './db';
import { USER_ID } from './seed';
import {
  episodeRef,
  truthOf,
  type Watch,
  watchedRow,
  watchFields,
} from './watchedCounters';

fc.configureGlobal({ seed: 20261130 });

const BUCKETS = [...WATCH_SOURCES, 'none'] as const;
type Bucket = (typeof BUCKETS)[number];

const rows = fc.array(fc.record({ fields: watchFields, ref: episodeRef }), {
  maxLength: 15,
});

/** Seeds a user's Watched partition; returns the counters' true values */
const seedPartition = (userId: string, input: ReadonlyArray<Watch>) => {
  const bySk = new Map(
    input.map(({ fields, ref }) => {
      const row = watchedRow(userId, ref, fields);
      return [row.sk, row] as const;
    }),
  );
  db.seed('Watched', [...bySk.values()]);
  return truthOf(bySk.values());
};

const asTotals = (counts: WatchSourceCounts) => ({
  ...counts.sources,
  none: counts.unknown,
});

/** The Cache key of each counter, found by its stored (never changing) name */
const counterKeys = (userId: string) => {
  const keys = profileCounterCacheKeys(userId);
  const named = (suffix: string) => {
    const key = keys.find((candidate) => candidate.endsWith(suffix));
    if (!key) throw new Error(`No counter key ends with ${suffix}`);
    return key;
  };
  return {
    count: named(':watched-count'),
    runtime: named(':watched-runtime:v3'),
    sources: Object.fromEntries(
      BUCKETS.map((bucket) => [bucket, named(`:watched-source:${bucket}`)]),
    ) as Record<Bucket, string>,
  };
};

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
});

describe('profile counters', () => {
  it('counters-5/7: the seed reads, the heal read and the source counts agree on one population', async () => {
    await fc.assert(
      fc.asyncProperty(rows, async (input) => {
        db.reset();
        const truth = seedPartition(USER_ID, input);
        const { totals } = await getWatchedBySeries(USER_ID);
        expect(await getAllTimeWatchedCount(USER_ID)).toBe(truth.count);
        expect(totals.count).toBe(truth.count);
        expect(await getAllTimeWatchedRuntime(USER_ID)).toBe(truth.runtime);
        expect(totals.runtime).toBe(truth.runtime);
        const sources = await getAllTimeSourceCounts(USER_ID);
        expect(asTotals(sources)).toEqual(truth.sources);
        expect(asTotals(totals.sources)).toEqual(truth.sources);
      }),
      { numRuns: 80 },
    );
  });

  it('counters-10/11: deltas, however many land at once, add up exactly (no clamping) and never create a counter', async () => {
    const keys = ['a', 'b', 'c', 'd'];
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          a: fc.option(fc.integer({ max: 5, min: 0 }), { nil: undefined }),
          b: fc.option(fc.integer({ max: 5, min: 0 }), { nil: undefined }),
          c: fc.option(fc.integer({ max: 5, min: 0 }), { nil: undefined }),
          d: fc.option(fc.integer({ max: 5, min: 0 }), { nil: undefined }),
        }),
        fc.array(
          fc.record({
            delta: fc.integer({ max: 40, min: -40 }),
            key: fc.constantFrom(...keys),
          }),
          // size 'max': many deltas landing at once, not only about 10
          { maxLength: 30, size: 'max' },
        ),
        async (initial, deltas) => {
          db.reset();
          for (const key of keys) {
            const value = initial[key as keyof typeof initial];
            if (value !== undefined) {
              await setCounter(`test:${key}`, value, { ttl: null });
            }
          }
          await Promise.all(
            deltas.map(({ delta, key }) => addToCounter(`test:${key}`, delta)),
          );
          for (const key of keys) {
            const value = initial[key as keyof typeof initial];
            const sum = deltas
              .filter((d) => d.key === key)
              .reduce((total, d) => total + d.delta, 0);
            expect(await getCounter(`test:${key}`)).toBe(
              value === undefined ? undefined : value + sum,
            );
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  it('counters-12: the heal replaces only a counter still as read, leaves missing ones, and a second run writes nothing', async () => {
    const stored = fc.option(fc.integer({ max: 30, min: -5 }), {
      nil: undefined,
    });
    const meanwhile = fc.option(fc.integer({ max: 3, min: -3 }), {
      nil: undefined,
    });
    type Counter = Readonly<{
      actual: number;
      meanwhile: number | undefined;
      stored: number | undefined;
    }>;
    const counter: fc.Arbitrary<Counter> = fc.record({
      actual: fc.nat({ max: 30 }),
      meanwhile,
      stored,
    });
    await fc.assert(
      fc.asyncProperty(
        counter,
        counter,
        fc.array(counter, {
          maxLength: BUCKETS.length,
          minLength: BUCKETS.length,
        }),
        async (count, runtime, sources) => {
          db.reset();
          const keys = counterKeys(USER_ID);
          const all: ReadonlyArray<readonly [string, Counter]> = [
            [keys.count, count],
            [keys.runtime, runtime],
            ...BUCKETS.map(
              (bucket, index) =>
                [keys.sources[bucket], sources[index]!] as const,
            ),
          ];
          for (const [key, { stored: value }] of all) {
            if (value !== undefined) {
              await setCounter(key, value, { ttl: null });
            }
          }
          const read = await readWatchedCounters(USER_ID);
          // A mark's delta lands between the job's read and its heal
          for (const [key, { meanwhile: delta }] of all) {
            if (delta) {
              await addToCounter(key, delta);
            }
          }
          const actual = {
            count: count.actual,
            runtime: runtime.actual,
            sources: {
              sources: Object.fromEntries(
                WATCH_SOURCES.map((source, index) => [
                  source,
                  sources[index]!.actual,
                ]),
              ) as Record<WatchSource, number>,
              unknown: sources[BUCKETS.length - 1]!.actual,
            },
          };
          await healWatchedCounters(USER_ID, read, actual);

          for (const [
            key,
            { actual: truth, meanwhile: delta, stored: value },
          ] of all) {
            const now = await getCounter(key);
            if (value === undefined) {
              expect(now).toBeUndefined();
            } else if (delta) {
              expect(now).toBe(value + delta);
            } else {
              expect(now).toBe(truth);
            }
          }

          // Once more from a fresh read: only what a mark kept from the
          // heal is replaced; a third run finds nothing to write
          await healWatchedCounters(
            USER_ID,
            await readWatchedCounters(USER_ID),
            actual,
          );
          for (const [key, { actual: truth, stored: value }] of all) {
            expect(await getCounter(key)).toBe(
              value === undefined ? undefined : truth,
            );
          }
          const writes = db.calls.length;
          await healWatchedCounters(
            USER_ID,
            await readWatchedCounters(USER_ID),
            actual,
          );
          expect(
            db.calls
              .slice(writes)
              .filter((call) => call.constructor.name === 'UpdateItemCommand'),
          ).toEqual([]);
        },
      ),
      { numRuns: 80 },
    );
  });

  it('counters-13: the read path never answers a negative or partial value', async () => {
    const stored = fc.oneof(
      fc.constant(undefined),
      fc.integer({ max: -1, min: -20 }),
      fc.constant(0),
      fc.integer({ max: 500, min: 1 }),
    );
    await fc.assert(
      fc.asyncProperty(
        rows,
        stored,
        stored,
        fc.array(stored, {
          maxLength: BUCKETS.length,
          minLength: BUCKETS.length,
        }),
        async (input, count, runtime, sources) => {
          db.reset();
          const truth = seedPartition(USER_ID, input);
          const keys = counterKeys(USER_ID);
          const seeded: ReadonlyArray<readonly [string, number | undefined]> = [
            [keys.count, count],
            [keys.runtime, runtime],
            ...BUCKETS.map(
              (bucket, index) =>
                [keys.sources[bucket], sources[index]] as const,
            ),
          ];
          for (const [key, value] of seeded) {
            if (value !== undefined) {
              await setCounter(key, value, { ttl: null });
            }
          }

          const answeredCount = await getAllTimeWatchedCount(USER_ID);
          expect(answeredCount).toBe(
            count !== undefined && count >= 0 ? count : truth.count,
          );
          const answeredRuntime = await getAllTimeWatchedRuntime(USER_ID);
          expect(answeredRuntime).toBe(
            runtime !== undefined && runtime > 0
              ? runtime
              : runtime === 0 && answeredCount === 0
                ? 0
                : truth.runtime,
          );
          const complete = sources.every(
            (value) => value !== undefined && value >= 0,
          );
          const answered = asTotals(await getAllTimeSourceCounts(USER_ID));
          expect(answered).toEqual(
            complete
              ? Object.fromEntries(
                  BUCKETS.map((bucket, index) => [bucket, sources[index]]),
                )
              : truth.sources,
          );
          // Reseeded whole from the one read it answered with
          for (const bucket of BUCKETS) {
            expect(await getCounter(keys.sources[bucket])).toBe(
              answered[bucket],
            );
          }
        },
      ),
      { numRuns: 80 },
    );
  });

  it('counters-15: every counter key a user gets is in profileCounterCacheKeys (what delete account clears)', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.stringMatching(/^[0-9A-HJKMNP-TV-Z]{26}$/),
        rows,
        fc.array(
          fc.record({
            delta: fc.integer({ max: 3, min: -3 }),
            source: fc.constantFrom(...WATCH_SOURCES, undefined),
          }),
          { maxLength: 6 },
        ),
        async (userId, input, sourceDeltas) => {
          db.reset();
          seedPartition(userId, input);
          await getAllTimeWatchedCount(userId);
          await getAllTimeWatchedRuntime(userId);
          await getAllTimeSourceCounts(userId);
          const bySource = new Map<WatchSource | undefined, number>();
          for (const { delta, source } of sourceDeltas) {
            bySource.set(source, (bySource.get(source) ?? 0) + delta);
          }
          await applyWatchedCounterDeltas({
            countDeltas: new Map([[userId, 1]]),
            runtimeDeltas: new Map([[userId, 30]]),
            sourceDeltas: new Map([[userId, bySource]]),
          });
          const { totals } = await getWatchedBySeries(userId);
          await healWatchedCounters(
            userId,
            await readWatchedCounters(userId),
            totals,
          );

          const keys = new Set(profileCounterCacheKeys(userId));
          expect(keys.size).toBe(profileCounterCacheKeys(userId).length);
          const written = db
            .dump('Cache')
            .map((item) => String(item.pk).replace(/^CACHE#/, ''));
          expect(written.length).toBeGreaterThan(0);
          for (const key of written) {
            expect(keys.has(key)).toBe(true);
          }
        },
      ),
      { numRuns: 40 },
    );
  });
});
