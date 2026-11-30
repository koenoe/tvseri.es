import {
  BatchWriteItemCommand,
  DeleteItemCommand,
  UpdateItemCommand,
} from '@aws-sdk/client-dynamodb';
import type { SQSEvent } from 'aws-lambda';
import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';

import { handler as undoImport } from '@/lambdas/undoImport';
import { WATCHED_SK_PREFIX } from '@/lib/db/watched/keys';
import { planBatch, writeWatchedBatch } from '@/lib/imports/write';
import { db, sqsMessages } from './db';
import { fakeShow } from './fixtures/tmdb';
import { lambdaContext } from './lambdaContext';
import { request } from './request';
import { seedUser, USER_ID } from './seed';

fc.configureGlobal({ numRuns: 40, seed: 20261130 });

const SHOW = 1396;
const JAN_2020 = Date.UTC(2020, 0, 1);
const MAY_2024 = Date.UTC(2024, 4, 1);
const UNDO_QUEUE = 'https://sqs.test/undo-import';

/** The show's six episodes as codes: S01E01 … S02E03 */
const CODES = ['S01E01', 'S01E02', 'S01E03', 'S02E01', 'S02E02', 'S02E03'];
const numbersOf = (code: string) => ({
  episodeNumber: Number(code.slice(4)),
  seasonNumber: Number(code.slice(1, 3)),
});

const item = (code: string, watchedAt = MAY_2024) => {
  const { episodeNumber, seasonNumber } = numbersOf(code);
  return {
    episode: {
      airDate: '2020-01-20T00:00:00.000Z',
      episodeNumber,
      runtime: 47,
      seasonNumber,
      stillPath: null,
      title: `Episode ${episodeNumber}`,
    },
    tvSeries: {
      id: SHOW,
      posterPath: '/bb.jpg',
      slug: 'breaking-bad',
      title: 'Breaking Bad',
    },
    watchedAt,
  };
};

/** A fresh user and show for each generated case (beforeEach runs once per test) */
const fresh = () => {
  db.reset();
  sqsMessages.length = 0;
  seedUser();
  fakeShow({
    id: SHOW,
    seasons: [
      { airDate: '2020-01-01', episodes: 3 },
      { airDate: '2021-01-01', episodes: 3 },
    ],
  });
};

const markByHand = async (codes: ReadonlyArray<string>, watchedAt: number) => {
  if (codes.length === 0) {
    return;
  }
  const response = await request(`/user/${USER_ID}/watched/batch`, {
    as: USER_ID,
    body: codes.map((code) => ({ ...item(code, watchedAt), userId: USER_ID })),
    method: 'POST',
  });
  expect(response.status).toBe(201);
};

const skip = async (codes: ReadonlyArray<string>) => {
  if (codes.length === 0) {
    return;
  }
  const response = await request(`/me/series/${SHOW}/prefs`, {
    as: USER_ID,
    body: { skip: codes },
    method: 'PATCH',
  });
  expect(response.status).toBe(200);
};

const skipped = async () => {
  const response = await request(`/me/series/${SHOW}/prefs`, { as: USER_ID });
  return ((await response.json()) as { skipped: string[] }).skipped;
};

const startImport = () =>
  request('/me/imports', { as: USER_ID, method: 'POST' });

const newImport = async () => {
  const response = await startImport();
  expect(response.status).toBe(201);
  return ((await response.json()) as { importId: string }).importId;
};

const sendBatch = (importId: string, codes: ReadonlyArray<string>) =>
  request(`/me/imports/${importId}/batch`, {
    as: USER_ID,
    body: codes.map((code) => item(code)),
    method: 'POST',
  });

const lastImport = async () =>
  (
    (await (await request('/me', { as: USER_ID })).json()) as {
      lastImport?: Readonly<{
        written: number;
        skipped?: number;
        undoRequestedAt?: number;
        undoneAt?: number;
      }>;
    }
  ).lastImport;

const requestUndo = (importId: string) =>
  request(`/me/imports/${importId}`, { as: USER_ID, method: 'DELETE' });

/** Runs queued Undo messages until none is left; the first run has `remainingMs` */
const runUndoQueue = async (remainingMs?: number) => {
  for (let round = 0; round < 20; round++) {
    const messages = sqsMessages.filter((m) => m.queueUrl === UNDO_QUEUE);
    if (messages.length === 0) {
      return;
    }
    sqsMessages.length = 0;
    await undoImport(
      {
        Records: messages.map((message, index) => ({
          body: JSON.stringify(message.body),
          messageId: `m${index}`,
        })),
      } as unknown as SQSEvent,
      lambdaContext(round === 0 ? remainingMs : undefined),
    );
  }
  throw new Error('Undo never finished');
};

const codeOf = (row: Readonly<Record<string, unknown>>) =>
  `S${String(row.seasonNumber).padStart(2, '0')}E${String(row.episodeNumber).padStart(2, '0')}`;

const watchedItems = () =>
  db
    .dump('Watched')
    .filter((row) => String(row.sk).startsWith(WATCHED_SK_PREFIX))
    .map((row) => ({
      code: codeOf(row),
      importId: row.importId as string | undefined,
      watchedAt: Number(row.watchedAt),
    }));

const codes = fc.subarray(CODES);

describe('import-16, -18, -19, -20: Undo puts the history back', () => {
  /**
   * Skipped and watched-by-hand episodes before the import, the import's
   * rows, the ones marked by hand again after it
   */
  const scenario = fc
    .record({
      batches: fc.integer({ max: 2, min: 1 }),
      imported: codes,
      preWatched: codes,
      /** The user marks an episode by hand between Undo's scan and its delete */
      race: fc.boolean(),
      reMarked: codes,
      shortRuns: fc.boolean(),
      skippedBefore: codes,
    })
    .map((s) => ({
      ...s,
      reMarked: s.reMarked.filter((code) => s.imported.includes(code)),
      skippedBefore: s.skippedBefore.filter(
        (code) => !s.preWatched.includes(code),
      ),
    }));

  it('no item keeps the import id; the skips it cleared come back where only it watched', async () => {
    await fc.assert(
      fc.asyncProperty(scenario, async (s) => {
        fresh();
        await markByHand(s.preWatched, JAN_2020);
        await skip(s.skippedBefore);
        const importId = await newImport();
        const half = Math.ceil(s.imported.length / s.batches);
        for (let at = 0; at < s.imported.length; at += half) {
          expect(
            (await sendBatch(importId, s.imported.slice(at, at + half))).status,
          ).toBe(201);
        }
        await markByHand(s.reMarked, MAY_2024 + 1);

        expect((await requestUndo(importId)).status).toBe(202);
        db.calls.length = 0;
        let raced: string | null = null;
        /** Where the hand mark's own calls start in db.calls */
        let racedAt = Number.POSITIVE_INFINITY;
        const send = db.send.bind(db);
        const spy = vi.spyOn(db, 'send').mockImplementation((async (
          command: never,
        ) => {
          const c = command as {
            input: { TableName?: string; Key?: { sk?: { S?: string } } };
          };
          if (
            s.race &&
            raced === null &&
            c instanceof DeleteItemCommand &&
            c.input.TableName === 'Watched'
          ) {
            const row = db
              .dump('Watched')
              .find((item) => item.sk === c.input.Key?.sk?.S);
            if (row) {
              raced = codeOf(row);
              racedAt = db.calls.length;
              await markByHand([raced], MAY_2024 + 2);
            }
          }
          return send(command);
        }) as never);
        try {
          await runUndoQueue(s.shortRuns ? 1_000 : undefined);
        } finally {
          spy.mockRestore();
        }
        const byHand = raced ? [...s.reMarked, raced] : s.reMarked;

        // import-19: the skips are back before the first delete
        const calls = db.calls;
        const firstDelete = calls.findIndex(
          (c) =>
            c instanceof DeleteItemCommand && c.input.TableName === 'Watched',
        );
        const firstRestore = calls.findIndex(
          (c, index) =>
            index < racedAt &&
            c instanceof UpdateItemCommand &&
            c.input.TableName === 'Lists',
        );
        if (firstDelete >= 0 && firstRestore >= 0) {
          expect(firstRestore).toBeLessThan(firstDelete);
        }

        // import-16: nothing keeps the id
        const items = watchedItems();
        expect(items.filter((row) => row.importId === importId)).toEqual([]);
        const expectedWatched = [
          ...new Set([...s.preWatched, ...byHand]),
        ].sort();
        expect(items.map((row) => row.code).sort()).toEqual(expectedWatched);

        // import-18, -20: skips the import cleared are back, unless re-marked by hand
        expect((await skipped()).sort()).toEqual(
          s.skippedBefore.filter((code) => !byHand.includes(code)).sort(),
        );
        expect((await lastImport())?.undoneAt).toEqual(expect.any(Number));
      }),
    );
  });
});

describe('import-14, -15, -17: claim, count and Undo guard', () => {
  type Step =
    | Readonly<{ kind: 'batch'; codes: ReadonlyArray<string>; fails: boolean }>
    | Readonly<{ kind: 'undo' }>
    | Readonly<{ kind: 'runUndo' }>
    | Readonly<{ kind: 'start' }>;

  const step: fc.Arbitrary<Step> = fc.oneof(
    {
      arbitrary: fc.record({
        codes: codes.filter((c) => c.length > 0),
        fails: fc.boolean(),
        kind: fc.constant('batch' as const),
      }),
      weight: 3,
    },
    fc.constant({ kind: 'undo' } as const),
    fc.constant({ kind: 'runUndo' } as const),
    fc.constant({ kind: 'start' } as const),
  );

  it('writes only after the claim, counts only what landed, and no import starts while an Undo runs', async () => {
    // A failed write is logged; the property checks what it left
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await fc.assert(
      fc.asyncProperty(fc.array(step, { maxLength: 7 }), async (steps) => {
        fresh();
        let importId = await newImport();
        /** What the batches that answered 201 reported, for the current import */
        let reported = 0;
        const send = db.send.bind(db);

        for (const s of steps) {
          if (s.kind === 'start') {
            const before = await lastImport();
            const response = await startImport();
            const undoRunning =
              before?.undoRequestedAt !== undefined &&
              before.undoneAt === undefined;
            expect(response.status).toBe(undoRunning ? 409 : 201);
            if (response.status === 201) {
              importId = ((await response.json()) as { importId: string })
                .importId;
              reported = 0;
            }
          } else if (s.kind === 'undo') {
            expect([202, 409]).toContain((await requestUndo(importId)).status);
          } else if (s.kind === 'runUndo') {
            await runUndoQueue();
          } else {
            // import-14: every watched write follows the claim in the same request
            const order: string[] = [];
            const spy = vi.spyOn(db, 'send').mockImplementation(((
              command: never,
            ) => {
              const c = command as {
                input: {
                  TableName?: string;
                  ConditionExpression?: string;
                  RequestItems?: Record<string, unknown>;
                };
              };
              if (
                c instanceof UpdateItemCommand &&
                c.input.TableName === 'Users' &&
                c.input.ConditionExpression?.includes(
                  'attribute_not_exists(lastImport.undoRequestedAt)',
                )
              ) {
                order.push('claim');
              }
              if (
                c instanceof BatchWriteItemCommand &&
                Object.keys(c.input.RequestItems ?? {}).includes('Watched')
              ) {
                order.push('write');
                if (s.fails) {
                  return Promise.reject(new Error('throttled'));
                }
              }
              return send(command);
            }) as never);
            const before = new Set(watchedItems().map((row) => row.code));
            const response = await sendBatch(importId, s.codes);
            spy.mockRestore();
            if (order.includes('write')) {
              expect(order.indexOf('claim')).toBeGreaterThanOrEqual(0);
              expect(order.indexOf('claim')).toBeLessThan(
                order.indexOf('write'),
              );
            }
            if (response.status === 201) {
              const { skipped: k, written } = (await response.json()) as {
                skipped: number;
                written: number;
              };
              reported += written + k;
              // New episodes are written; ones already watched are skipped
              expect({ skipped: k, written }).toEqual({
                skipped: s.codes.filter((code) => before.has(code)).length,
                written: s.codes.filter((code) => !before.has(code)).length,
              });
            }
          }
          // import-15: the import counts exactly what its answered batches reported
          const last = await lastImport();
          expect((last?.written ?? 0) + (last?.skipped ?? 0)).toBe(reported);
        }
      }),
      {
        // An import starts again once the last one's Undo has finished
        examples: [
          [[{ kind: 'undo' }, { kind: 'runUndo' }, { kind: 'start' }]],
        ],
      },
    );
  });
});

const SYNC_TAG = 'netflix-sync:00000000-0000-4000-8000-0000000000aa';
const OTHER_TAG = 'netflix-sync:00000000-0000-4000-8000-0000000000bb';

/** A batch as a sync or an import sends it: repeats and rewatches on another day */
const batchOf = fc.array(
  fc.record({
    code: fc.constantFrom(...CODES),
    later: fc.boolean(),
  }),
  { maxLength: 10, minLength: 1 },
);

const toBatch = (
  entries: ReadonlyArray<Readonly<{ code: string; later: boolean }>>,
) =>
  entries.map(({ code, later }) => item(code, later ? MAY_2024 + 1 : MAY_2024));

describe('import-13: planBatch partitions a batch', () => {
  const scenario = fc.record({
    batch: batchOf,
    byHand: codes,
    own: fc.constantFrom(undefined, SYNC_TAG, OTHER_TAG),
    synced: codes,
  });

  it('each episode once, the first wins; "already written" only for its own id on the same date', async () => {
    await fc.assert(
      fc.asyncProperty(scenario, async ({ batch, byHand, own, synced }) => {
        fresh();
        await markByHand(byHand, JAN_2020);
        const syncedOnly = synced.filter((code) => !byHand.includes(code));
        if (syncedOnly.length > 0) {
          await writeWatchedBatch(
            USER_ID,
            SYNC_TAG,
            syncedOnly.map((code) => item(code)),
          );
        }
        const plan = await planBatch(USER_ID, toBatch(batch), own);

        const firsts = new Map<string, boolean>();
        for (const { code, later } of batch) {
          if (!firsts.has(code)) {
            firsts.set(code, later);
          }
        }
        expect(
          plan.toWrite.length +
            plan.alreadyWatched.length +
            plan.alreadyWritten,
        ).toBe(firsts.size);
        const written = [...firsts].filter(
          ([code, later]) =>
            own === SYNC_TAG && syncedOnly.includes(code) && !later,
        ).length;
        expect(plan.alreadyWritten).toBe(written);
        expect(
          plan.toWrite.map(
            (i) => `S0${i.episode.seasonNumber}E0${i.episode.episodeNumber}`,
          ),
        ).toEqual(
          [...firsts.keys()].filter(
            (code) => !byHand.includes(code) && !syncedOnly.includes(code),
          ),
        );
        for (const i of plan.toWrite) {
          const code = `S0${i.episode.seasonNumber}E0${i.episode.episodeNumber}`;
          expect(i.watchedAt).toBe(firsts.get(code) ? MAY_2024 + 1 : MAY_2024);
        }
      }),
    );
  });
});

describe('import-21: a batch sent again after a failure counts as one send', () => {
  const scenario = fc.record({ batch: batchOf, byHand: codes });

  it('written and skipped equal a single successful send', async () => {
    await fc.assert(
      fc.asyncProperty(scenario, async ({ batch, byHand }) => {
        const options = { countOwnWrites: true } as const;
        fresh();
        await markByHand(byHand, JAN_2020);
        const once = await writeWatchedBatch(
          USER_ID,
          SYNC_TAG,
          toBatch(batch),
          options,
        );

        fresh();
        await markByHand(byHand, JAN_2020);
        // The episodes land, then the request dies before it answers
        const send = db.send.bind(db);
        const spy = vi.spyOn(db, 'send').mockImplementation((async (
          command: never,
        ) => {
          const result = await send(command);
          const c = command as {
            input: { RequestItems?: Record<string, unknown> };
          };
          if (
            c instanceof BatchWriteItemCommand &&
            Object.keys(c.input.RequestItems ?? {}).includes('Watched')
          ) {
            throw new Error('timed out');
          }
          return result;
        }) as never);
        await writeWatchedBatch(
          USER_ID,
          SYNC_TAG,
          toBatch(batch),
          options,
        ).catch(() => null);
        spy.mockRestore();
        const again = await writeWatchedBatch(
          USER_ID,
          SYNC_TAG,
          toBatch(batch),
          options,
        );

        expect(again).toEqual(once);
      }),
    );
  });
});
