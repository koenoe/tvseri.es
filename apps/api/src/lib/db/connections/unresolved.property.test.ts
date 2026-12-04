import { TransactWriteItemsCommand } from '@aws-sdk/client-dynamodb';
import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';

import { db } from '../../../../test/db';
import { deleteConnection } from './index';
import {
  addUnresolved,
  closeUnresolved,
  dismissAllUnresolved,
  MAX_OPEN,
  resolveOpenOf,
} from './unresolved';

fc.configureGlobal({ seed: 20261130 });

/**
 * The review list against a model, step by step: adds from runs that hold
 * the claim or lost it, closes, Skip all (with an entry closed while it
 * runs), Disconnect, relink and new runs. After every step the open count is
 * the number of open entries, within its cap, and no entry is open and
 * closed at once; a closed entry never opens again.
 */

const USER = 'user-1';
const NOW = Date.parse('2026-11-19T12:00:00Z');

/** A linked connection whose run is `runId` (its own item: `runItem`) */
const connectionItem = (runId: string) => ({
  createdAt: NOW,
  lastSyncedAt: null,
  latestEpisodeTitle: null,
  latestTitle: null,
  latestWatchedAt: null,
  pk: `USER#${USER}`,
  profileId: 'profile',
  profileName: null,
  secret: 'sealed',
  service: 'netflix',
  sk: 'SERVICE#netflix',
  status: 'ok',
  syncRunId: runId,
  total: null,
  userAgent: null,
  userId: USER,
  via: 'extension',
});

/** The connection's run, on its own item */
const runItem = (runId: string, chainId = runId) => ({
  pk: `USER#${USER}`,
  service: 'netflix',
  sk: 'SYNC#netflix',
  sync: {
    chainId,
    error: null,
    films: 0,
    finishedAt: null,
    heartbeatAt: NOW,
    invalid: 0,
    newest: null,
    notThisShow: 0,
    page: 0,
    requestedAt: NOW,
    runId,
    skipped: 0,
    state: 'running',
    stopBefore: null,
    strikes: 0,
    unresolved: 0,
    unresolvedOverflow: 0,
    written: 0,
  },
  userId: USER,
});

const KINDS = ['ambiguous', 'series-not-found', 'looks-watched'] as const;
type Kind = (typeof KINDS)[number];

const problemOf = (kind: Kind) =>
  kind === 'ambiguous'
    ? { candidates: [], kind }
    : kind === 'series-not-found'
      ? { kind }
      : {
          after: { episodeNumber: 2, seasonNumber: 1 },
          episode: { episodeNumber: 1, seasonNumber: 1, title: 'E1' },
          kind,
          series: {
            id: 1,
            network: null,
            posterImage: null,
            title: 'Show',
            year: null,
          },
        };

type Step =
  | Readonly<{ op: 'add'; key: string; kind: Kind; own: 'current' | 'old' }>
  | Readonly<{ op: 'close'; keys: ReadonlyArray<string> }>
  | Readonly<{ op: 'resolveOpen'; keys: ReadonlyArray<string> }>
  | Readonly<{
      op: 'skipAll';
      group?: 'ambiguous' | 'not-found' | 'looks-watched';
      racing: boolean;
    }>
  | Readonly<{ op: 'disconnect' }>
  | Readonly<{ op: 'relink' }>
  | Readonly<{ op: 'newRun'; sameChain: boolean }>;

const keyArb = fc.integer({ max: 11, min: 0 }).map((n) => `id${n}`);
const stepArb: fc.Arbitrary<Step> = fc.oneof(
  {
    arbitrary: fc.record({
      key: keyArb,
      kind: fc.constantFrom(...KINDS),
      op: fc.constant('add' as const),
      own: fc.constantFrom(
        'current' as const,
        'current' as const,
        'old' as const,
      ),
    }),
    weight: 6,
  },
  {
    arbitrary: fc.record({
      keys: fc.array(keyArb, { maxLength: 3 }),
      op: fc.constant('close' as const),
    }),
    weight: 2,
  },
  {
    arbitrary: fc.record({
      keys: fc.array(keyArb, { maxLength: 3 }),
      op: fc.constant('resolveOpen' as const),
    }),
    weight: 1,
  },
  {
    arbitrary: fc.record(
      {
        group: fc.constantFrom(
          'ambiguous' as const,
          'not-found' as const,
          'looks-watched' as const,
        ),
        op: fc.constant('skipAll' as const),
        racing: fc.boolean(),
      },
      { requiredKeys: ['op', 'racing'] },
    ),
    weight: 1,
  },
  { arbitrary: fc.constant({ op: 'disconnect' as const }), weight: 2 },
  { arbitrary: fc.constant({ op: 'relink' as const }), weight: 1 },
  {
    arbitrary: fc.record({
      op: fc.constant('newRun' as const),
      sameChain: fc.boolean(),
    }),
    weight: 1,
  },
);

const GROUP_KINDS: Readonly<Record<string, ReadonlyArray<Kind>>> = {
  ambiguous: ['ambiguous'],
  'looks-watched': ['looks-watched'],
  'not-found': ['series-not-found'],
};

// A step reads the table (up to 500 entries) once and checks that snapshot
const items = () => db.dump('Connections');
type Snapshot = ReturnType<typeof items>;
const idsUnder = (snapshot: Snapshot, prefix: string) =>
  snapshot
    .map((item) => String(item.sk))
    .filter((sk) => sk.startsWith(prefix))
    .map((sk) => sk.slice(prefix.length));
const openIds = (snapshot = items()) =>
  idsUnder(snapshot, 'UNRESOLVED#netflix#');
const closedIds = (snapshot: Snapshot) => idsUnder(snapshot, 'CLOSED#netflix#');
const openCount = (snapshot: Snapshot) =>
  Number(
    snapshot.find((item) => item.sk === 'UNRESOLVEDCOUNT#netflix')?.open ?? 0,
  );

/** Open entries from earlier syncs, as many as the start calls for */
const seedFilled = (filled: number) => {
  db.seed('Connections', [
    ...Array.from({ length: filled }, (_, n) => ({
      chainId: 'long-ago',
      createdAt: NOW,
      kind: 'series-not-found',
      pk: `USER#${USER}`,
      row: { episode: 'E', season: 'S', title: 'T' },
      sk: `UNRESOLVED#netflix#old${String(n).padStart(4, '0')}`,
      watchedAt: NOW,
    })),
    ...(filled > 0
      ? [{ open: filled, pk: `USER#${USER}`, sk: 'UNRESOLVEDCOUNT#netflix' }]
      : []),
  ]);
};

describe('the review list (property)', () => {
  it('keeps its count, cap and closed entries whatever happens, in any order', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(0, 4, MAX_OPEN - 2),
        fc.array(stepArb, { maxLength: 25 }),
        async (filled, steps) => {
          db.reset();
          let run = 0;
          let chain = 0;
          let connected = true;
          db.seed('Connections', [connectionItem('run-0'), runItem('run-0')]);
          seedFilled(filled);
          const everClosed = new Set<string>();
          /** Which chain added each open entry, and its kind */
          const openBy = new Map<
            string,
            Readonly<{ chain: string; kind: Kind }>
          >();
          let raceArmed = false;
          const send = db.send.bind(db);
          const race = vi
            .spyOn(db, 'send')
            .mockImplementation(async (command) => {
              if (raceArmed && command instanceof TransactWriteItemsCommand) {
                raceArmed = false;
                const deleted = (command.input.TransactItems ?? []).find(
                  (item) => item.Delete,
                )?.Delete?.Key?.sk?.S;
                if (deleted) {
                  await closeUnresolved(
                    USER,
                    'netflix',
                    [deleted.slice('UNRESOLVED#netflix#'.length)],
                    'resolvedAt',
                    NOW,
                  );
                }
              }
              return send(command);
            });

          try {
            for (const step of steps) {
              const before = items();
              const openBefore = new Set(openIds(before));
              if (step.op === 'add') {
                const current = {
                  chainId: `chain-${chain}`,
                  runId: `run-${run}`,
                };
                const ctx =
                  step.own === 'current'
                    ? current
                    : { chainId: 'chain-old', runId: 'run-old' };
                const added = await addUnresolved(
                  USER,
                  'netflix',
                  ctx,
                  {
                    key: step.key,
                    problem: problemOf(step.kind),
                    row: { episode: 'E', season: 'S', title: 'T' },
                    watchedAt: NOW,
                  },
                  NOW,
                );
                const holds = connected && step.own === 'current';
                if (!holds) {
                  expect(added).toBe('stale');
                  expect(items()).toEqual(before);
                } else if (everClosed.has(step.key)) {
                  expect(added).toBe('known');
                } else if (openBefore.has(step.key)) {
                  expect(added).toBe(
                    openBy.get(step.key)?.chain === ctx.chainId
                      ? 'added'
                      : 'known',
                  );
                } else if (openBefore.size >= MAX_OPEN) {
                  expect(added).toBe('full');
                  expect(openIds()).not.toContain(step.key);
                } else {
                  expect(added).toBe('added');
                  openBy.set(step.key, { chain: ctx.chainId, kind: step.kind });
                }
              } else if (step.op === 'close' || step.op === 'resolveOpen') {
                const closed =
                  step.op === 'close'
                    ? await closeUnresolved(
                        USER,
                        'netflix',
                        step.keys,
                        'dismissedAt',
                        NOW,
                      )
                    : await resolveOpenOf(USER, 'netflix', step.keys, NOW);
                const wanted = new Set(
                  step.keys.filter((key) => openBefore.has(key)),
                );
                expect(closed).toBe(connected ? wanted.size : 0);
              } else if (step.op === 'skipAll') {
                const kinds = step.group ? GROUP_KINDS[step.group] : null;
                // Another tab closes one of its entries between Skip all's
                // read and its transaction
                raceArmed = step.racing;
                await dismissAllUnresolved(USER, 'netflix', step.group, NOW);
                raceArmed = false;
                if (connected) {
                  // Nothing of the group stays open
                  for (const id of openIds()) {
                    const kind = openBy.get(id)?.kind ?? 'series-not-found';
                    expect(kinds == null || !kinds.includes(kind)).toBe(true);
                  }
                }
              } else if (step.op === 'disconnect') {
                await deleteConnection(USER, 'netflix');
                connected = false;
              } else if (step.op === 'relink') {
                db.seed('Connections', [
                  connectionItem(`run-${run}`),
                  runItem(`run-${run}`, `chain-${chain}`),
                ]);
                connected = true;
              } else {
                run += 1;
                chain = step.sameChain ? chain : run;
                if (connected) {
                  db.seed('Connections', [
                    connectionItem(`run-${run}`),
                    runItem(`run-${run}`, `chain-${chain}`),
                  ]);
                }
              }

              const after = items();
              const open = openIds(after);
              const closed = closedIds(after);
              for (const id of closed) {
                everClosed.add(id);
                openBy.delete(id);
              }
              if (!connected) {
                // A Disconnect leaves the list as it was
                expect(new Set(open)).toEqual(openBefore);
              }
              expect(openCount(after)).toBe(open.length);
              expect(open.length).toBeLessThanOrEqual(MAX_OPEN);
              for (const id of everClosed) {
                expect(open).not.toContain(id);
              }
            }
          } finally {
            race.mockRestore();
          }
        },
      ),
      { numRuns: 40 },
    );
  });
});
