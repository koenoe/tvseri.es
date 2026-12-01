import { BatchWriteItemCommand } from '@aws-sdk/client-dynamodb';
import { unmarshall } from '@aws-sdk/util-dynamodb';
import { todayUtc } from '@tvseri.es/utils';
import fc from 'fast-check';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  getCacheEntries,
  getCacheEntry,
  getCacheItem,
  getCacheItems,
  getCounter,
  invalidateCacheItemsAsOf,
  setCacheItem,
  setCacheItemAsOf,
  setCacheItems,
  takeFromAllowance,
} from '@/lib/db/cache';
import { claim } from '@/lib/db/cache/singleFlight';
import { nextUtcMidnight } from '@/lib/upstream/allowance';

import { db } from './db';

fc.configureGlobal({ numRuns: 100, seed: 20261130 });

/** The Cache table's own item for `key` */
const row = (key: string) =>
  db.dump('Cache').find((item) => item.pk === `CACHE#${key}`);

beforeEach(() => {
  vi.useFakeTimers({ now: Date.UTC(2026, 10, 14, 12), toFake: ['Date'] });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('a value through the Cache table', () => {
  it('comes back deep-equal for any JSON value that is not a string', async () => {
    const notString = fc
      .jsonValue({ maxDepth: 3 })
      // JSON has no -0: it comes back as 0, which is the same number
      .map((value) => JSON.parse(JSON.stringify(value)) as unknown)
      .filter((value) => typeof value !== 'string');
    await fc.assert(
      fc.asyncProperty(notString, async (value) => {
        db.reset();
        await setCacheItem('round-trip', value, { ttl: 60 });
        // null is stored as null and read back as null: a cached null is a hit
        expect(await getCacheItem('round-trip')).toEqual(value);
      }),
    );
  });

  it('undefined comes back as null', async () => {
    await setCacheItem('round-trip', undefined);
    expect(await getCacheItem('round-trip')).toBeNull();
  });

  it('a string comes back as itself only when it is not JSON itself', async () => {
    const strings = fc.oneof(
      fc.string(),
      // Strings that are JSON text: '123', 'true', 'null', '"a"', '[1]'
      fc.jsonValue({ maxDepth: 1 }).map((value) => JSON.stringify(value)),
      fc.constant('#1a2b3c'),
    );
    await fc.assert(
      fc.asyncProperty(strings, async (text) => {
        db.reset();
        await setCacheItem('round-trip', text);
        let parsed: unknown = text;
        try {
          parsed = JSON.parse(text);
        } catch {
          // not JSON: stays the string
        }
        expect(await getCacheItem('round-trip')).toEqual(parsed);
      }),
    );
  });
});

describe('the expiry boundary', () => {
  /** Seconds from now to the item's expiresAt */
  const offset = fc.integer({ max: 5, min: -5 });

  it('every read and claim agree: expiresAt <= now is gone', async () => {
    await fc.assert(
      fc.asyncProperty(
        offset,
        fc.integer({ max: 999, min: 0 }),
        async (seconds, ms) => {
          db.reset();
          vi.setSystemTime(Date.UTC(2026, 10, 14, 12) + ms);
          const now = Math.floor(Date.now() / 1000);
          const expiresAt = now + seconds;
          const expired = expiresAt <= now;
          db.seed('Cache', [
            { expiresAt, pk: 'CACHE#value', value: '{"a":1}' },
            { expiresAt, pk: 'CACHE#count', value: 7 },
            { expiresAt, pk: 'CACHE#claim:job', value: 'null' },
          ]);

          expect((await getCacheEntry('value'))?.expired).toBe(expired);
          expect((await getCacheEntries(['value'])).get('value')?.expired).toBe(
            expired,
          );
          expect(await getCacheItem('value')).toEqual(
            expired ? undefined : { a: 1 },
          );
          expect((await getCacheItems(['value'])).has('value')).toBe(!expired);
          expect(await getCounter('count')).toBe(expired ? undefined : 7);
          expect(await claim('job', 30)).toBe(expired);
        },
      ),
    );
  });
});

describe('setCacheItems', () => {
  const MAX_VALUE_BYTES = 380_000;

  /** A value, now and then one around the item size limit */
  const value = fc.oneof(
    { arbitrary: fc.jsonValue({ maxDepth: 2 }), weight: 4 },
    {
      arbitrary: fc
        .integer({ max: MAX_VALUE_BYTES + 4, min: MAX_VALUE_BYTES - 4 })
        // A string is stored as is: exactly that many bytes
        .map((bytes) => 'é'.repeat(4) + 'x'.repeat(bytes - 8)),
      weight: 1,
    },
  );
  const entries = fc.array(
    fc.tuple(fc.constantFrom('a', 'b', 'c', 'd', 'e'), value),
    { maxLength: 40 },
  );

  it('writes each key once with its last value, and never an oversized one', async () => {
    await fc.assert(
      fc.asyncProperty(entries, async (written) => {
        db.reset();
        // The same spy across runs (and shrinks): only this run's calls
        const send = vi.spyOn(db, 'send');
        send.mockClear();
        await setCacheItems(written, { ttl: 60 });

        const sent = send.mock.calls.flatMap(([command]) =>
          command instanceof BatchWriteItemCommand
            ? Object.values(command.input.RequestItems ?? {}).flat()
            : [],
        );
        const sentKeys = sent.map((request) =>
          String(unmarshall(request.PutRequest?.Item ?? {}).pk),
        );
        expect(new Set(sentKeys).size).toBe(sentKeys.length);
        for (const request of sent) {
          const stored = String(
            unmarshall(request.PutRequest?.Item ?? {}).value ?? '',
          );
          expect(Buffer.byteLength(stored, 'utf8')).toBeLessThanOrEqual(
            MAX_VALUE_BYTES,
          );
        }

        const last = new Map(written);
        for (const [key, lastValue] of last) {
          const text =
            typeof lastValue === 'string'
              ? lastValue
              : JSON.stringify(lastValue);
          const fits = Buffer.byteLength(text, 'utf8') <= MAX_VALUE_BYTES;
          expect(row(key) === undefined).toBe(!fits);
          if (fits && lastValue !== null) {
            expect(row(key)?.value).toBe(text);
          }
        }
      }),
      { numRuns: 40 },
    );
  });
});

// DynamoDB refuses an item over 400 KB: a single write past the limit is a
// UserError that never stores, so it is not sent at all
describe('setCacheItem and setCacheItemAsOf', () => {
  const MAX_VALUE_BYTES = 380_000;
  const near = fc
    .integer({ max: MAX_VALUE_BYTES + 4, min: MAX_VALUE_BYTES - 4 })
    .map((bytes) => 'é'.repeat(4) + 'x'.repeat(bytes - 8));

  it('store a value up to the limit and send none past it', async () => {
    await fc.assert(
      fc.asyncProperty(near, fc.boolean(), async (text, asOf) => {
        db.reset();
        const fits = Buffer.byteLength(text, 'utf8') <= MAX_VALUE_BYTES;
        const stored = asOf
          ? await setCacheItemAsOf('big', text, 1)
          : await setCacheItem('big', text).then(() => fits);
        expect(stored).toBe(fits);
        expect(row('big')?.value).toBe(fits ? text : undefined);
        expect(db.calls).toHaveLength(fits ? 1 : 0);
      }),
      { numRuns: 30 },
    );
  });
});

describe('the asOf guard', () => {
  type Op =
    | Readonly<{ kind: 'set'; asOf: number; value: number }>
    | Readonly<{ kind: 'invalidate'; asOf: number }>;

  const op: fc.Arbitrary<Op> = fc.oneof(
    fc.record({
      asOf: fc.integer({ max: 20, min: 1 }),
      kind: fc.constant('set' as const),
      value: fc.nat(1000),
    }),
    fc.record({
      asOf: fc.integer({ max: 20, min: 1 }),
      kind: fc.constant('invalidate' as const),
    }),
  );

  it('stores only over no asOf or a strictly older one; an invalidation shuts out older reads', async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(op, { maxLength: 12 }), async (ops) => {
        db.reset();
        let model: Readonly<{ asOf?: number; value: unknown }> | undefined;
        for (const step of ops) {
          if (step.kind === 'set') {
            const stored = await setCacheItemAsOf('k', step.value, step.asOf);
            const expected =
              model?.asOf === undefined || model.asOf < step.asOf;
            expect(stored).toBe(expected);
            if (expected) {
              model = { asOf: step.asOf, value: step.value };
            }
          } else {
            await invalidateCacheItemsAsOf(['k'], step.asOf);
            model = { asOf: step.asOf, value: null };
          }
          expect(row('k')?.asOf).toBe(model?.asOf);
          expect((await getCacheItem('k')) ?? null).toEqual(
            model?.value ?? null,
          );
        }
        // No value from a read that started before the last invalidation
        const lastInvalidation = ops
          .map((step) => step.kind)
          .lastIndexOf('invalidate');
        const after = ops.slice(lastInvalidation + 1);
        const invalidatedAt = ops[lastInvalidation]?.asOf ?? 0;
        const value = await getCacheItem('k');
        if (lastInvalidation >= 0 && value !== null) {
          expect(
            after.some(
              (step) =>
                step.kind === 'set' &&
                step.asOf > invalidatedAt &&
                step.value === value,
            ),
          ).toBe(true);
        }
      }),
    );
  });
});

describe('the daily allowance', () => {
  it('lets exactly min(N, cap) of N concurrent takers through', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ max: 30, min: 0 }),
        fc.integer({ max: 20, min: 1 }),
        async (takers, cap) => {
          db.reset();
          const taken = await Promise.all(
            Array.from({ length: takers }, () =>
              takeFromAllowance('quota', cap, 60),
            ),
          );
          expect(taken.filter(Boolean)).toHaveLength(Math.min(takers, cap));
          expect((await getCounter('quota')) ?? 0).toBe(Math.min(takers, cap));
        },
      ),
      { numRuns: 60 },
    );
  });

  it("the counter's day and the breaker's reopening agree", () => {
    fc.assert(
      fc.property(
        fc.integer({ max: Date.UTC(2100, 0, 1), min: Date.UTC(2000, 0, 1) }),
        (now) => {
          const reopen = nextUtcMidnight(now);
          expect(reopen).toBeGreaterThan(now);
          expect(reopen - now).toBeLessThanOrEqual(86_400_000);
          const day = new Date(`${todayUtc(now)}T00:00:00Z`);
          day.setUTCDate(day.getUTCDate() + 1);
          expect(todayUtc(reopen)).toBe(day.toISOString().slice(0, 10));
        },
      ),
    );
  });
});
