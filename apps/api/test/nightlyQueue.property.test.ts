import { SQSClient } from '@aws-sdk/client-sqs';
import { userKey } from '@tvseri.es/utils';
import type { SQSEvent, SQSRecord } from 'aws-lambda';
import fc from 'fast-check';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ACTIVE_USER_WINDOW_MS } from '@/constants';
import { handler as cron } from '@/lambdas/validateWatchedStatusCron';
import { ACTIVE_PK } from '@/lib/db/user';
import { eachRecordInTime } from '@/lib/sqs';
import {
  queueWatchedStatusValidation,
  recheckWatchedStatusIfInactive,
} from '@/lib/watchedStatus';
import { db } from './db';
import { seedUser } from './seed';

fc.configureGlobal({ numRuns: 60, seed: 20261130 });

const NOW = Date.UTC(2026, 10, 30, 3);
const DAY = 24 * 60 * 60 * 1000;

type Entry = Readonly<{ Id?: string; MessageBody?: string }>;
type Batch = Readonly<{ entries: ReadonlyArray<Entry>; ids: string[] }>;

/**
 * SQS as the job sees it: refuses `refuseOnce` users' first send and
 * `refuseTwice` users' second too (throttling); records every batch
 */
const fakeSqs = (
  refuseOnce: ReadonlySet<string>,
  refuseTwice: ReadonlySet<string>,
) => {
  const batches: Batch[] = [];
  const attempts = new Map<string, number>();
  vi.spyOn(SQSClient.prototype, 'send').mockImplementation((async (
    command: Readonly<{ input: { Entries?: ReadonlyArray<Entry> } }>,
  ) => {
    const entries = command.input.Entries ?? [];
    const ids = entries.map(
      (entry) => (JSON.parse(entry.MessageBody ?? '{}') as { id: string }).id,
    );
    batches.push({ entries, ids });
    const Failed = entries.flatMap((entry, index) => {
      const id = ids[index]!;
      const attempt = (attempts.get(id) ?? 0) + 1;
      attempts.set(id, attempt);
      const refused =
        (attempt === 1 && refuseOnce.has(id)) ||
        (attempt === 2 && refuseTwice.has(id));
      return refused
        ? [{ Code: 'Throttled', Id: entry.Id, SenderFault: false }]
        : [];
    });
    return { Failed, Successful: [] };
  }) as never);
  return { attempts, batches };
};

// size 'max': fast-check otherwise stops arrays near 10 ids, one batch
const userIds = fc.uniqueArray(fc.stringMatching(/^[A-Z0-9]{6,12}$/), {
  maxLength: 35,
  size: 'max',
});

/** Users, some refused once, some of those refused again */
const queueCase = userIds.chain((ids) =>
  fc.tuple(fc.subarray(ids), fc.nat()).chain(([once, n]) =>
    fc.record({
      ids: fc.constant(ids),
      once: fc.constant(once),
      twice: fc.subarray(once, { maxLength: n % (once.length + 1) }),
    }),
  ),
);

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
});

describe('queueWatchedStatusValidation (nightly-2)', () => {
  it('sends batches of at most 10 ids only, retries exactly the refused once, and counts what still failed', async () => {
    await fc.assert(
      fc.asyncProperty(queueCase, async ({ ids, once, twice }) => {
        const { attempts, batches } = fakeSqs(new Set(once), new Set(twice));
        const failed = await queueWatchedStatusValidation(ids);

        expect(failed).toBe(twice.length);
        for (const batch of batches) {
          expect(batch.entries.length).toBeLessThanOrEqual(10);
          expect(batch.entries.map((entry) => entry.Id)).toEqual(
            batch.entries.map((_, index) => `${index}`),
          );
          for (const entry of batch.entries) {
            expect(Object.keys(JSON.parse(entry.MessageBody ?? '{}'))).toEqual([
              'id',
            ]);
          }
        }
        for (const id of ids) {
          expect(attempts.get(id)).toBe(once.includes(id) ? 2 : 1);
        }
      }),
    );
  });
});

describe('the nightly cron (nightly-1)', () => {
  it('queues exactly the users active within the window, never throws for refused sends, and throws when the index read fails', async () => {
    const user = fc.record({
      daysAgo: fc.integer({ max: 60, min: 0 }),
      id: fc.stringMatching(/^[A-Z0-9]{6,12}$/),
    });
    await fc.assert(
      fc.asyncProperty(
        fc.uniqueArray(user, {
          maxLength: 25,
          selector: (u) => u.id,
          size: 'max',
        }),
        fc.nat(),
        fc.boolean(),
        async (users, refuseSeed, queryFails) => {
          db.reset();
          vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
          for (const { daysAgo, id } of users) {
            seedUser({
              activePk: ACTIVE_PK,
              id,
              lastActiveAt: new Date(NOW - daysAgo * DAY - 1000).toISOString(),
            });
          }
          const active = users
            .filter(
              ({ daysAgo }) => daysAgo * DAY + 1000 <= ACTIVE_USER_WINDOW_MS,
            )
            .map(({ id }) => id);
          const refused = new Set(
            active.filter((_, index) => (refuseSeed >> index) & 1),
          );
          const { attempts } = fakeSqs(refused, refused);
          const send = db.send.bind(db);
          const spy = vi
            .spyOn(db, 'send')
            .mockImplementation(async (command) => {
              if (queryFails && command.constructor.name === 'QueryCommand') {
                throw new Error('ProvisionedThroughputExceededException');
              }
              return send(command);
            });
          try {
            if (queryFails) {
              await expect(cron()).rejects.toThrow();
              return;
            }
            const result = await cron();
            expect(result).toEqual({
              failedCount: refused.size,
              queuedCount: active.length - refused.size,
            });
            expect(new Set(attempts.keys())).toEqual(new Set(active));
          } finally {
            spy.mockRestore();
            vi.useRealTimers();
          }
        },
      ),
      { numRuns: 40 },
    );
  });
});

describe('recheckWatchedStatusIfInactive (nightly-3)', () => {
  it('queues a returning user at most once per window, only when both dates are older, and never throws', async () => {
    // undefined: never; otherwise days ago
    const daysAgo = fc.option(fc.integer({ max: 60, min: 0 }), {
      nil: undefined,
    });
    await fc.assert(
      fc.asyncProperty(
        daysAgo,
        daysAgo,
        fc.integer({ max: 4, min: 1 }),
        fc.boolean(),
        fc.boolean(),
        async (activeDays, recheckDays, visits, sqsThrows, activeMeanwhile) => {
          db.reset();
          vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
          const iso = (days: number | undefined) =>
            days === undefined
              ? undefined
              : new Date(NOW - days * DAY - 1000).toISOString();
          const activity = {
            lastActiveAt: iso(activeDays),
            lastRecheckAt: iso(recheckDays),
          };
          // A watch since the request read the user: stored, not in `activity`
          seedUser({
            id: 'RETURNING',
            ...activity,
            ...(activeMeanwhile && {
              lastActiveAt: new Date(NOW - 1000).toISOString(),
            }),
          });
          const callsBefore = db.calls.length;
          const { batches } = fakeSqs(new Set(), new Set());
          if (sqsThrows) {
            vi.spyOn(SQSClient.prototype, 'send').mockRejectedValue(
              new Error('SQS down'),
            );
          }
          try {
            // Parallel requests of one visit, each with the activity it read
            await Promise.all(
              Array.from({ length: visits }, () =>
                recheckWatchedStatusIfInactive('RETURNING', activity),
              ),
            );
            const old = (days: number | undefined) =>
              days === undefined || days * DAY + 1000 > ACTIVE_USER_WINDOW_MS;
            const due = old(activeDays) && old(recheckDays);
            const claimable = due && !activeMeanwhile;
            const queued = batches.flatMap((batch) => batch.ids);
            expect(queued).toEqual(
              claimable && !sqsThrows ? ['RETURNING'] : [],
            );
            const stored = db
              .dump('Users')
              .find((item) => item.pk === userKey('RETURNING'));
            // Claimed (once) exactly when due as stored, whatever SQS did
            expect(stored?.lastRecheckAt !== activity.lastRecheckAt).toBe(
              claimable,
            );
            // Not due by what the request read: not even a claim is tried
            if (!due) {
              expect(db.calls.slice(callsBefore)).toEqual([]);
            }
          } finally {
            vi.useRealTimers();
          }
        },
      ),
      { numRuns: 80 },
    );
  });
});

describe('eachRecordInTime (nightly-4)', () => {
  it('handles or reports every record; a record never starts without its reserve; one failure never fails the others', async () => {
    // The time left: anything, or right at the reserve (exactly the reserve
    // still starts a record)
    const record = fc.record({
      left: fc.oneof(
        fc.nat({ max: 40_000 }).map((ms) => () => ms),
        fc
          .integer({ max: 1, min: -1 })
          .map((offset) => (reserve: number) => reserve + offset),
      ),
      throws: fc.boolean(),
    });
    await fc.assert(
      fc.asyncProperty(
        fc.array(record, { maxLength: 10 }),
        fc.nat({ max: 30_000 }),
        async (drawn, reserveMs) => {
          const records = drawn.map(({ left, throws }) => ({
            remaining: Math.max(0, left(reserveMs)),
            throws,
          }));
          // The time left as each record comes up, in order
          let checks = 0;
          const context = {
            getRemainingTimeInMillis: () => records[checks++]?.remaining ?? 0,
          };
          const event = {
            Records: records.map((_, index) => ({
              body: '{}',
              messageId: `m${index}`,
            })),
          } as unknown as SQSEvent;
          const started: string[] = [];
          const response = await eachRecordInTime(
            event,
            context as never,
            reserveMs,
            async (sqsRecord: SQSRecord) => {
              const index = Number(sqsRecord.messageId.slice(1));
              started.push(sqsRecord.messageId);
              expect(records[index]!.remaining).toBeGreaterThanOrEqual(
                reserveMs,
              );
              if (records[index]!.throws) {
                throw new Error('one user failed');
              }
            },
            'TEST',
          );
          const failed = response.batchItemFailures.map(
            (f) => f.itemIdentifier,
          );
          const expected = records.flatMap((r, index) =>
            r.remaining < reserveMs || r.throws ? [`m${index}`] : [],
          );
          expect(failed).toEqual(expected);
          expect(started).toEqual(
            records.flatMap((r, index) =>
              r.remaining < reserveMs ? [] : [`m${index}`],
            ),
          );
        },
      ),
    );
  });
});
