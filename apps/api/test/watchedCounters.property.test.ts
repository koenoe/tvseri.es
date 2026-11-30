import { WATCH_SOURCES, watchSourceOf } from '@tvseri.es/schemas';
import { userKey } from '@tvseri.es/utils';
import type { DynamoDBRecord } from 'aws-lambda';
import fc from 'fast-check';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { handler } from '@/lambdas/watched';
import { setCounter } from '@/lib/db/cache';
import { getWatchedBySeries } from '@/lib/db/watched';
import {
  getAllTimeSourceCounts,
  getAllTimeWatchedCount,
  getAllTimeWatchedRuntime,
  profileCounterCacheKeys,
  readWatchedCounters,
} from '@/lib/profileCounters';
import { db } from './db';
import { OTHER_USER_ID, seedUser, USER_ID } from './seed';
import { streamEvent } from './stream';
import {
  episodeRef,
  type Row,
  recordOf,
  truthOf,
  watchedRow,
  watchFields,
} from './watchedCounters';

// The lists half of a batch is resyncShow's (watchedStreamLists.test.ts);
// here it only has to succeed or fail, so the counters can be checked alone
const { resyncShow } = vi.hoisted(() => ({
  resyncShow: vi.fn(async () => 'in_progress' as const),
}));
vi.mock('@/lib/listSync', () => ({ resyncShow }));

fc.configureGlobal({ seed: 20261130 });

const BUCKETS = [...WATCH_SOURCES, 'none'] as const;

/** The stored counters as plain numbers (missing: undefined) */
const countersOf = async (userId: string) => {
  const { count, runtime, sources } = await readWatchedCounters(userId);
  return { count, runtime, sources: { ...sources } };
};

/** Seeds every counter the way the read path does: from consistent reads */
const seedCounters = async (userId: string) => {
  await getAllTimeWatchedCount(userId);
  await getAllTimeWatchedRuntime(userId);
  await getAllTimeSourceCounts(userId);
};

type Op =
  | Readonly<{
      kind: 'put';
      ref: fc.RecordValue<typeof episodeRef>;
      fields: fc.RecordValue<typeof watchFields>;
    }>
  | Readonly<{
      kind: 'modify';
      pick: number;
      fields: fc.RecordValue<typeof watchFields>;
    }>
  | Readonly<{ kind: 'delete'; pick: number }>;

const op: fc.Arbitrary<Op> = fc.oneof(
  fc.record({
    fields: watchFields,
    kind: fc.constant('put' as const),
    ref: episodeRef,
  }),
  fc.record({
    fields: watchFields,
    kind: fc.constant('modify' as const),
    pick: fc.nat(),
  }),
  fc.record({ kind: fc.constant('delete' as const), pick: fc.nat() }),
);

const initialRows = fc.array(
  fc.record({ fields: watchFields, ref: episodeRef }),
  {
    maxLength: 12,
  },
);

/**
 * A user's Watched partition, as `state` and in the fake table: applies one
 * write and returns the record DynamoDB emits for it (none when nothing
 * changed). A re-mark or overwrite keeps the runtime: a MODIFY that
 * changes it is accepted drift, healed nightly.
 */
const partition = (userId: string) => {
  const state = new Map<string, Row>();
  const apply = (write: Op): DynamoDBRecord | null => {
    const existing = [...state.values()];
    const picked =
      write.kind === 'put' || existing.length === 0
        ? undefined
        : existing[write.pick % existing.length];
    if (write.kind !== 'put' && !picked) return null;
    const before =
      write.kind === 'put'
        ? state.get(watchedRow(userId, write.ref, write.fields).sk)
        : picked;
    let after: Row | undefined;
    if (write.kind === 'delete') {
      after = undefined;
    } else {
      const ref = write.kind === 'put' ? write.ref : picked!;
      const row = watchedRow(userId, ref, write.fields);
      after = before
        ? watchedRow(userId, ref, { ...write.fields, runtime: before.runtime })
        : row;
    }
    const sk = (after ?? before)!.sk;
    if (after) {
      state.set(sk, after);
      db.seed('Watched', [after]);
    } else {
      state.delete(sk);
      db.table('Watched').delete({ pk: before!.pk, sk });
    }
    return recordOf(before, after);
  };
  const seed = (
    rows: ReadonlyArray<fc.RecordValue<typeof initialRows>[number]>,
  ) => {
    for (const { fields, ref } of rows) {
      apply({ fields, kind: 'put', ref });
    }
  };
  return { apply, seed, state };
};

const sumOfSources = (sources: Readonly<Record<string, number | undefined>>) =>
  BUCKETS.reduce((sum, bucket) => sum + (sources[bucket] ?? 0), 0);

/** Makes the next delivery fail in one of the batch's idempotent steps */
const failNext = (step: 'resync' | 'invalidate') => {
  if (step === 'resync') {
    resyncShow.mockRejectedValueOnce(new Error('TMDB down'));
    return () => undefined;
  }
  const send = db.send.bind(db);
  const spy = vi.spyOn(db, 'send').mockImplementation(async (command) => {
    if (command.constructor.name === 'BatchWriteItemCommand') {
      throw new Error('ProvisionedThroughputExceededException');
    }
    return send(command);
  });
  return () => spy.mockRestore();
};

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('the watched stream keeps the all-time counters', () => {
  it('counters-1/2/3/4/9: seeded from a consistent read, then any puts, re-marks and deletes in any batches, retried after a failure, end at the true values', async () => {
    const batch = fc.record({
      fail: fc.constantFrom('none', 'none', 'resync', 'invalidate'),
      ops: fc.array(op, { maxLength: 6, minLength: 1 }),
    });
    await fc.assert(
      fc.asyncProperty(
        initialRows,
        fc.array(batch, { maxLength: 5 }),
        async (initial, batches) => {
          db.reset();
          resyncShow.mockClear();
          seedUser();
          const user = partition(USER_ID);
          user.seed(initial);
          await seedCounters(USER_ID);

          for (const { fail, ops } of batches) {
            const records = ops
              .map(user.apply)
              .filter((record): record is DynamoDBRecord => record !== null);
            if (records.length === 0) continue;
            const event = streamEvent(records);
            const before = await countersOf(USER_ID);
            if (fail !== 'none') {
              const restore = failNext(fail);
              await expect(handler(event)).rejects.toThrow();
              restore();
              // counters-9: nothing applied, so the retry applies it once
              expect(await countersOf(USER_ID)).toEqual(before);
            }
            await handler(event);
            // counters-1: a batch moves the sources by what it moves the count
            const after = await countersOf(USER_ID);
            expect(sumOfSources(after.sources)).toBe(after.count);
          }

          const truth = truthOf(user.state.values());
          expect(await countersOf(USER_ID)).toEqual(truth);
          // counters-4: and so does the heal's read of the partition
          const { totals } = await getWatchedBySeries(USER_ID);
          expect({
            count: totals.count,
            runtime: totals.runtime,
            sources: {
              ...totals.sources.sources,
              none: totals.sources.unknown,
            },
          }).toEqual(truth);
        },
      ),
      { numRuns: 60 },
    );
  });

  it('counters-2/3: specials never move a counter, a MODIFY never moves the count or runtime (even one that changes it), and the sources move by where the record came from', async () => {
    const modify = fc.record({
      after: watchFields,
      before: watchFields,
      ref: episodeRef,
    });
    await fc.assert(
      fc.asyncProperty(
        fc.array(modify, { maxLength: 8, minLength: 1 }),
        initialRows,
        async (modifies, specials) => {
          db.reset();
          seedUser();
          const user = partition(USER_ID);
          user.seed(specials);
          await seedCounters(USER_ID);
          const start = await countersOf(USER_ID);
          const expected = { ...start.sources } as Record<string, number>;
          const records: DynamoDBRecord[] = [];
          for (const { after, before, ref } of modifies) {
            const old = watchedRow(USER_ID, ref, before);
            const now = watchedRow(USER_ID, ref, after);
            records.push(recordOf(old, now));
            if (ref.seasonNumber > 0) {
              expected[watchSourceOf(old) ?? 'none']! -= 1;
              expected[watchSourceOf(now) ?? 'none']! += 1;
            }
          }
          for (const { fields, ref } of specials) {
            const special = watchedRow(
              USER_ID,
              { ...ref, seasonNumber: 0 },
              fields,
            );
            records.push(
              recordOf(undefined, special),
              recordOf(special, undefined),
            );
          }
          await handler(streamEvent(records));
          expect(await countersOf(USER_ID)).toEqual({
            count: start.count,
            runtime: start.runtime,
            sources: expected,
          });
        },
      ),
      { numRuns: 60 },
    );
  });

  it('counters-14: writes nothing back for a user who is gone or being deleted', async () => {
    const GONE = '01JUSERGONEGONEGONEGONEGON';
    const users = [USER_ID, OTHER_USER_ID, GONE];
    await fc.assert(
      fc.asyncProperty(
        fc.array(
          fc.record({
            fields: watchFields,
            ref: episodeRef.filter((ref) => ref.seasonNumber > 0),
            user: fc.constantFrom(...users),
          }),
          { maxLength: 10, minLength: 1 },
        ),
        async (writes) => {
          db.reset();
          resyncShow.mockClear();
          seedUser();
          seedUser({
            deletionRequestedAt: '2026-11-29T00:00:00.000Z',
            id: OTHER_USER_ID,
          });
          // GONE has no Users row: delete account removed it
          for (const userId of [OTHER_USER_ID, GONE]) {
            for (const key of profileCounterCacheKeys(userId)) {
              await setCounter(key, 7, { ttl: null });
            }
          }
          const cacheBefore = db.dump('Cache');
          const records = writes.map(({ fields, ref, user }) =>
            recordOf(undefined, watchedRow(user, ref, fields)),
          );
          await handler(streamEvent(records));

          const dead = (pk: unknown) =>
            String(pk).includes(OTHER_USER_ID) || String(pk).includes(GONE);
          expect(db.dump('Cache').filter((item) => dead(item.pk))).toEqual(
            cacheBefore.filter((item) => dead(item.pk)),
          );
          expect(
            db.dump('Users').find((u) => u.pk === userKey(GONE)),
          ).toBeUndefined();
          expect(
            db.dump('Users').find((u) => u.pk === userKey(OTHER_USER_ID))
              ?.lastActiveAt,
          ).toBeUndefined();
          for (const [input] of resyncShow.mock.calls as unknown as [
            { userId: string },
          ][]) {
            expect(input.userId).toBe(USER_ID);
          }
        },
      ),
      { numRuns: 40 },
    );
  });
});
