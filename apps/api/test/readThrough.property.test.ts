import fc from 'fast-check';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/utils/logWarn', () => ({ logWarn: () => undefined }));

import { readThrough, readThroughMany } from '@/lib/db/cache/readThrough';
import {
  DAY_BUILD_TTL,
  readDayBuild,
  readThroughDay,
} from '@/lib/db/cache/readThroughDay';
import { readThroughStale } from '@/lib/db/cache/readThroughStale';
import { PARTIAL_TTL } from '@/utils/cacheHeader';

import { db } from './db';

fc.configureGlobal({ numRuns: 150, seed: 20261130 });

const NOW = Date.UTC(2026, 10, 14, 12);
const NOW_S = NOW / 1000;

type Row = Readonly<Record<string, unknown>>;

/** A stored value: none, fresh, or past its life (still in the table) */
type Stored = Readonly<{
  state: 'none' | 'fresh' | 'expired';
  value: number | null;
}>;

const stored: fc.Arbitrary<Stored> = fc.record({
  state: fc.constantFrom('none', 'fresh', 'expired' as const),
  value: fc.option(fc.nat(99), { nil: null }),
});

/** What a load does: answers a value, or fails */
type Load = Readonly<{ fails: boolean; value: number | null }>;

const load: fc.Arbitrary<Load> = fc.record({
  fails: fc.boolean(),
  value: fc.option(fc.nat(99), { nil: null }),
});

/** Seconds to store, `null` for good, `false` to not store */
const ttl = fc.constantFrom(60, 3600, null, false as const);

/** Cache-table operations that fail (throttled, a network blip) */
const failing = fc.record({ reads: fc.boolean(), writes: fc.boolean() });

const READS = new Set(['GetItemCommand', 'BatchGetItemCommand']);
const WRITES = new Set(['PutItemCommand', 'BatchWriteItemCommand']);

/** Makes the Cache table's reads and/or writes throw; returns the undo */
const failCache = ({
  reads,
  writes,
}: Readonly<{ reads: boolean; writes: boolean }>) => {
  const send = db.send.bind(db);
  const spy = vi.spyOn(db, 'send').mockImplementation(async (command) => {
    const name = command.constructor.name;
    if ((reads && READS.has(name)) || (writes && WRITES.has(name))) {
      throw Object.assign(new Error('throttled'), {
        name: 'ThrottlingException',
      });
    }
    return send(command);
  });
  return () => spy.mockRestore();
};

const seedPlain = (key: string, { state, value }: Stored) => {
  if (state === 'none') {
    return;
  }
  db.seed('Cache', [
    {
      expiresAt: state === 'fresh' ? NOW_S + 60 : NOW_S - 1,
      pk: `CACHE#${key}`,
      value: JSON.stringify(value),
    },
  ]);
};

const rows = (): ReadonlyArray<Row> =>
  db
    .dump('Cache')
    .filter((row) => !String(row.pk).startsWith('CACHE#claim:'))
    .sort((a, b) => String(a.pk).localeCompare(String(b.pk)));

const settle = async <T>(promise: Promise<T>) =>
  promise.then(
    (value) => ({ ok: true as const, value }),
    () => ({ ok: false as const }),
  );

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('readThrough', () => {
  it('serves a hit, loads a miss once, falls back on an expired value, and a cache failure is a miss', async () => {
    await fc.assert(
      fc.asyncProperty(
        stored,
        load,
        ttl,
        failing,
        async (before, loaded, seconds, fails) => {
          db.reset();
          seedPlain('k', before);
          const seeded = rows();
          const loads = vi.fn(async () => {
            if (loaded.fails) {
              throw new Error('upstream down');
            }
            return loaded.value;
          });
          const undo = failCache(fails);
          // `false` (not stored) is a function's answer, never a constant
          const ttlOf = seconds === false ? () => false as const : seconds;
          const result = await settle(readThrough('k', ttlOf, loads));
          undo();

          const seen = fails.reads ? 'none' : before.state;
          if (seen === 'fresh') {
            expect(result).toEqual({ ok: true, value: before.value });
            expect(loads).not.toHaveBeenCalled();
            return;
          }
          expect(loads).toHaveBeenCalledTimes(1);
          if (loaded.fails) {
            expect(result).toEqual(
              seen === 'expired'
                ? { ok: true, value: before.value }
                : { ok: false },
            );
            // The expired value is not stored again
            expect(rows()).toEqual(seeded);
            return;
          }
          expect(result).toEqual({ ok: true, value: loaded.value });
          if (seconds === false || fails.writes) {
            expect(rows()).toEqual(seeded);
            return;
          }
          const row = rows()[0];
          // A null is stored as null: a cached null is a hit
          expect(row?.value).toBe(
            loaded.value === null ? null : JSON.stringify(loaded.value),
          );
          expect(row?.expiresAt).toBe(
            seconds === null ? undefined : NOW_S + seconds,
          );
        },
      ),
    );
  });
});

describe('readThroughMany', () => {
  // Enough keys that a failure can be a tenth of the misses or less (the
  // share `tolerate` lets through), with a load that fails now and then
  const KEYS = 24;
  const ids = fc.array(fc.integer({ max: KEYS, min: 1 }), { maxLength: 40 });
  const perId = <T>(arbitrary: fc.Arbitrary<T>) =>
    fc.array(arbitrary, { maxLength: KEYS, minLength: KEYS });
  const sometimesFails: fc.Arbitrary<Load> = fc.record({
    fails: fc.integer({ max: 9, min: 0 }).map((roll) => roll === 0),
    value: fc.option(fc.nat(99), { nil: null }),
  });
  const ttlByValue = fc.constantFrom<
    Readonly<{
      name: string;
      fn: (value: number | null) => number | null | false;
    }>
  >(
    { fn: () => 60, name: 'a minute' },
    { fn: (value) => (value === null ? false : 3600), name: 'not a null' },
    {
      fn: (value) => (value === null ? 60 : null),
      name: 'null short, else for good',
    },
  );

  it('answers and stores as readThrough per distinct key would', async () => {
    await fc.assert(
      fc.asyncProperty(
        ids,
        perId(stored),
        perId(sometimesFails),
        ttlByValue,
        fc.constantFrom('reject', 'tolerate' as const),
        failing,
        async (items, before, loaded, chosenTtl, failures, fails) => {
          const key = (id: number) => `item:${id}`;
          const loadOf = (calls: Map<number, number>) => async (id: number) => {
            calls.set(id, (calls.get(id) ?? 0) + 1);
            const outcome = loaded[id - 1];
            if (!outcome || outcome.fails) {
              throw new Error('upstream down');
            }
            return outcome.value;
          };
          const seed = () => {
            db.reset();
            for (let id = 1; id <= KEYS; id++) {
              seedPlain(key(id), before[id - 1] ?? { state: 'none', value: 0 });
            }
          };

          // One readThrough per distinct key, the model
          seed();
          const singleCalls = new Map<number, number>();
          let undo = failCache(fails);
          const single = new Map<number, number | null>();
          let singleFailed = 0;
          const distinct = [...new Set(items)];
          for (const id of distinct) {
            const result = await settle(
              readThrough(key(id), chosenTtl.fn, () => loadOf(singleCalls)(id)),
            );
            if (result.ok) {
              single.set(id, result.value);
            } else {
              singleFailed++;
            }
          }
          undo();
          const singleRows = rows();

          seed();
          const seededRows = rows();
          const manyCalls = new Map<number, number>();
          const callsBefore = db.calls.length;
          undo = failCache(fails);
          const many = await settle(
            readThroughMany(items, {
              concurrency: 3,
              failures,
              key,
              load: loadOf(manyCalls),
              ttl: chosenTtl.fn,
            }),
          );
          undo();
          const commands = db.calls
            .slice(callsBefore)
            .map((command) => command.constructor.name);
          // One batch read, never one read per key
          expect(commands.filter((name) => name === 'GetItemCommand')).toEqual(
            [],
          );
          expect(
            commands.filter((name) => name === 'BatchGetItemCommand').length,
          ).toBeLessThanOrEqual(1);

          // `tolerate` drops up to a tenth of the loads (the misses), no more
          const rejects =
            singleFailed > 0 &&
            (failures === 'reject' || singleFailed > singleCalls.size * 0.1);

          // Loaded at most once per distinct key, and only where readThrough
          // loads (a rejection may come before the queued loads have started)
          for (const [id, count] of manyCalls) {
            expect(count).toBe(1);
            expect(singleCalls.has(id)).toBe(true);
          }
          if (!rejects) {
            expect(manyCalls).toEqual(singleCalls);
          }
          if (rejects) {
            expect(many.ok).toBe(false);
            expect(rows()).toEqual(seededRows);
            return;
          }
          expect(many).toEqual({ ok: true, value: single });
          expect(rows()).toEqual(singleRows);
        },
      ),
    );
  });
});

describe('readThroughStale', () => {
  /** A stored copy: none, fresh, or past freshUntil (however old) */
  const copy = fc.record({
    age: fc.constantFrom('none', 'fresh', 'old' as const),
    value: fc.nat(99),
  });
  const freshness = fc.constantFrom<
    Readonly<{ name: string; fn: (value: number) => number | false }>
  >(
    { fn: () => 600, name: '10 minutes' },
    { fn: (value) => (value % 2 === 0 ? 3600 : false), name: 'odd not stored' },
  );

  it('serves a fresh copy, refreshes an old one once, and falls back on it however old', async () => {
    await fc.assert(
      fc.asyncProperty(
        copy,
        load,
        freshness,
        fc.option(fc.boolean(), { nil: undefined }),
        fc.integer({ max: 86_400 * 30, min: 600 }),
        failing,
        async (before, loaded, fresh, otherRefreshing, keepSeconds, fails) => {
          db.reset();
          if (before.age !== 'none') {
            db.seed('Cache', [
              {
                expiresAt: NOW_S + 86_400,
                pk: 'CACHE#stale',
                value: JSON.stringify({
                  freshUntil: before.age === 'fresh' ? NOW + 1 : NOW,
                  value: before.value,
                }),
              },
            ]);
          }
          // undefined: no single-flight; true: another Lambda holds the claim
          if (otherRefreshing) {
            db.seed('Cache', [
              {
                expiresAt: NOW_S + 30,
                pk: 'CACHE#claim:refresh:stale',
                value: 'null',
              },
            ]);
          }
          const value = loaded.value ?? 0;
          const loads = vi.fn(async () => {
            if (loaded.fails) {
              throw new Error('upstream down');
            }
            return value;
          });
          const seeded = rows();
          const undo = failCache(fails);
          const result = await settle(
            readThroughStale('stale', fresh.fn, keepSeconds, loads, {
              singleFlightSeconds:
                otherRefreshing === undefined ? undefined : 30,
            }),
          );
          undo();

          // A failed Cache read is no copy (best effort, never an error)
          const seen = fails.reads ? 'none' : before.age;
          if (
            seen === 'fresh' ||
            // An unwritable claim refreshes anyway (best effort)
            (seen === 'old' && otherRefreshing === true && !fails.writes)
          ) {
            expect(result).toEqual({ ok: true, value: before.value });
            expect(loads).not.toHaveBeenCalled();
            return;
          }
          expect(loads).toHaveBeenCalledTimes(1);
          const row = rows()[0];
          if (loaded.fails) {
            expect(result).toEqual(
              seen === 'none'
                ? { ok: false }
                : { ok: true, value: before.value },
            );
            return;
          }
          expect(result).toEqual({ ok: true, value });
          const seconds = fresh.fn(value);
          if (fails.writes) {
            expect(rows()).toEqual(seeded);
            return;
          }
          if (seconds === false) {
            expect(row === undefined).toBe(before.age === 'none');
            if (row) {
              expect(JSON.parse(String(row.value)).value).toBe(before.value);
            }
            return;
          }
          expect(JSON.parse(String(row?.value))).toEqual({
            freshUntil: NOW + seconds * 1000,
            value,
          });
          expect(row?.expiresAt).toBe(NOW_S + keepSeconds);
        },
      ),
    );
  });

  it('a stored copy is served once the wait is over; the late load still stores', async () => {
    vi.useFakeTimers({
      now: NOW,
      toFake: ['Date', 'setTimeout', 'clearTimeout'],
    });
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ max: 500, min: 0 }),
        fc.integer({ max: 500, min: 1 }),
        async (loadMs, waitMs) => {
          // A load ending on the wait's last tick could go either way
          fc.pre(loadMs !== waitMs);
          db.reset();
          vi.setSystemTime(NOW);
          db.seed('Cache', [
            {
              expiresAt: NOW_S + 86_400,
              pk: 'CACHE#slow',
              value: JSON.stringify({ freshUntil: NOW - 1, value: 1 }),
            },
          ]);
          const reading = readThroughStale(
            'slow',
            600,
            86_400,
            () =>
              new Promise<number>((resolve) =>
                setTimeout(() => resolve(2), loadMs),
              ),
            { waitMs },
          );
          await vi.advanceTimersByTimeAsync(Math.max(loadMs, waitMs) + 1);
          expect(await reading).toBe(loadMs < waitMs ? 2 : 1);
          // Stored either way, once the load ends
          expect(JSON.parse(String(rows()[0]?.value)).value).toBe(2);
        },
      ),
      { numRuns: 60 },
    );
  });

  it('guarded: a load that began before the key was cleared serves its value but stores nothing', async () => {
    db.reset();
    let finish: ((value: number) => void) | undefined;
    const reading = readThroughStale(
      'guarded',
      600,
      86_400,
      () =>
        new Promise<number>((resolve) => {
          finish = resolve;
        }),
      { guarded: true },
    );
    await vi.waitFor(() => expect(finish).toBeDefined());
    // a follow clears the key as of a moment after the load began
    db.seed('Cache', [
      { asOf: NOW + 1000, expiresAt: NOW_S + 600, pk: 'CACHE#guarded' },
    ]);
    finish?.(7);
    expect(await reading).toBe(7);
    expect(
      db.dump('Cache').find((row) => row.pk === 'CACHE#guarded'),
    ).not.toHaveProperty('value');

    // a load that begins after it stores
    vi.setSystemTime(NOW + 2000);
    expect(
      await readThroughStale('guarded', 600, 86_400, async () => 8, {
        guarded: true,
      }),
    ).toBe(8);
    expect(
      await readThroughStale('guarded', 600, 86_400, async () => 9, {
        guarded: true,
      }),
    ).toBe(8);
    vi.setSystemTime(NOW);
  });
});

describe('readThroughDay', () => {
  const DAY = '2026-11-14';
  const YESTERDAY = '2026-11-13';
  const key = (day: string) => `day:${day}`;

  const today = fc.constantFrom('none', 'fresh', 'old' as const);

  it('builds once per claim and stands in today’s older build, else yesterday’s', async () => {
    await fc.assert(
      fc.asyncProperty(
        today,
        fc.boolean(),
        fc.constantFrom('free', 'held', 'unwritable' as const),
        fc.boolean(),
        fc.option(fc.integer({ max: 86_400, min: 60 }), {
          nil: false as const,
        }),
        failing,
        async (
          todayBuild,
          hasYesterday,
          claimState,
          buildFails,
          seconds,
          fails,
        ) => {
          db.reset();
          const build = (value: string, freshUntil: number) => ({
            expiresAt: NOW_S + 86_400,
            pk: `CACHE#${key(value === 'yesterday' ? YESTERDAY : DAY)}`,
            value: JSON.stringify({ freshUntil, value }),
          });
          if (todayBuild !== 'none') {
            db.seed('Cache', [
              build('older', todayBuild === 'fresh' ? NOW + 1 : NOW),
            ]);
          }
          if (hasYesterday) {
            db.seed('Cache', [build('yesterday', NOW - 1)]);
          }
          if (claimState === 'held') {
            db.seed('Cache', [
              {
                expiresAt: NOW_S + 30,
                pk: `CACHE#claim:build:${key(DAY)}`,
                value: 'null',
              },
            ]);
          }
          const send = db.send.bind(db);
          const spy = vi
            .spyOn(db, 'send')
            .mockImplementation(async (command) => {
              const item = (
                command as { input?: { Item?: { pk?: { S?: string } } } }
              ).input?.Item;
              const name = command.constructor.name;
              const isClaim = item?.pk?.S?.startsWith('CACHE#claim:');
              if (
                (claimState === 'unwritable' &&
                  name === 'PutItemCommand' &&
                  isClaim) ||
                (fails.reads && name === 'GetItemCommand') ||
                (fails.writes && name === 'PutItemCommand' && !isClaim)
              ) {
                throw new Error('throttled');
              }
              return send(command);
            });
          const loads = vi.fn(async () => {
            if (buildFails) {
              throw new Error('TMDB down');
            }
            return 'built';
          });
          const result = await settle(
            readThroughDay({ day: DAY, key, load: loads, ttl: () => seconds }),
          );
          spy.mockRestore();

          // A failed Cache read is no build (best effort, never an error)
          const seenToday = fails.reads ? 'none' : todayBuild;
          const instead =
            seenToday !== 'none'
              ? { fallback: false, value: 'older' }
              : hasYesterday && !fails.reads
                ? { fallback: true, value: 'yesterday' }
                : undefined;

          if (seenToday === 'fresh') {
            expect(result).toEqual({
              ok: true,
              value: { fallback: false, value: 'older' },
            });
            expect(loads).not.toHaveBeenCalled();
            return;
          }
          if (claimState === 'held' && instead) {
            expect(result).toEqual({ ok: true, value: instead });
            expect(loads).not.toHaveBeenCalled();
            return;
          }
          expect(loads).toHaveBeenCalledTimes(1);
          if (buildFails) {
            expect(result).toEqual(
              instead ? { ok: true, value: instead } : { ok: false },
            );
            return;
          }
          if (seconds === false) {
            expect(result).toEqual({
              ok: true,
              value: instead ?? { fallback: false, value: 'built' },
            });
            return;
          }
          expect(result).toEqual({
            ok: true,
            value: { fallback: false, value: 'built' },
          });
          const row = rows().find(
            (stored) => stored.pk === `CACHE#${key(DAY)}`,
          );
          if (fails.writes) {
            // Not stored, never an error
            expect(JSON.parse(String(row?.value ?? '{}')).value).not.toBe(
              'built',
            );
            return;
          }
          expect(JSON.parse(String(row?.value))).toEqual({
            freshUntil: NOW + seconds * 1000,
            value: 'built',
          });
          // Kept two more days, for the next day's fallback
          expect(row?.expiresAt).toBe(NOW_S + seconds + 2 * 86_400);
        },
      ),
    );
  });
});

describe('readDayBuild', () => {
  const DAY = '2026-11-14';
  const key = (day: string) => `build:${day}`;

  it('stores a partial build an hour and a complete one a day; a stand-in is always partial', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.boolean(),
        fc.boolean(),
        fc.boolean(),
        fc.boolean(),
        async (partial, hasYesterday, othersBuilding, buildFails) => {
          db.reset();
          if (hasYesterday) {
            db.seed('Cache', [
              {
                expiresAt: NOW_S + 86_400,
                pk: `CACHE#${key('2026-11-13')}`,
                value: JSON.stringify({
                  freshUntil: NOW - 1,
                  value: { partial: false, when: 'yesterday' },
                }),
              },
            ]);
          }
          if (othersBuilding) {
            db.seed('Cache', [
              {
                expiresAt: NOW_S + 30,
                pk: `CACHE#claim:build:${key(DAY)}`,
                value: 'null',
              },
            ]);
          }
          const result = await settle(
            readDayBuild({
              day: DAY,
              key,
              load: async () => {
                if (buildFails) {
                  throw new Error('TMDB down');
                }
                return { partial, when: 'today' };
              },
            }),
          );

          if (!result.ok) {
            expect(hasYesterday).toBe(false);
            expect(buildFails).toBe(true);
            return;
          }
          if (result.value.when === 'yesterday') {
            // Another day's build standing in never passes as complete
            expect(result.value.partial).toBe(true);
            return;
          }
          expect(result.value.partial).toBe(partial);
          const row = rows().find(
            (stored) => stored.pk === `CACHE#${key(DAY)}`,
          );
          expect(JSON.parse(String(row?.value)).freshUntil).toBe(
            NOW + (partial ? PARTIAL_TTL : DAY_BUILD_TTL) * 1000,
          );
        },
      ),
    );
  });
});
