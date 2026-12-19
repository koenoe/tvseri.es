import { randomUUID } from 'node:crypto';
import {
  DeleteItemCommand,
  type TransactWriteItem,
  TransactWriteItemsCommand,
  UpdateItemCommand,
} from '@aws-sdk/client-dynamodb';
import { marshall } from '@aws-sdk/util-dynamodb';
import {
  type ConnectionService,
  type ConnectionSyncError,
  ConnectionSyncRunSchema,
  isManualSync,
} from '@tvseri.es/schemas';
import { DAY_MS } from '@tvseri.es/utils';
import { Resource } from 'sst';
import * as v from 'valibot';

import { transactIf, writeIf } from '../conditional';
import type { StoredSync } from './index';
import { connectionKey, syncKey } from './keys';

/**
 * Its own item (`SYNC#{service}`), so a checkpoint per history page writes a
 * small item, not the sealed session. The connection keeps `syncRunId`, so the
 * run's session writes check their claim there alone. Every later write is
 * conditional on the run's id: a stale run's update never lands, and Disconnect
 * deletes both items so it can't bring one back. Writes to both (the claim, a
 * run's end) are one transaction.
 */

/** A run whose last checkpoint is older than this is dead: a new one may start */
const SYNC_STALE_MS = 20 * 60 * 1000;
/** Mirrors the claim's DynamoDB condition */
export const isSyncStalled = (
  sync: Pick<StoredSync, 'heartbeatAt' | 'state'>,
  now = Date.now(),
): boolean =>
  (sync.state === 'queued' || sync.state === 'running') &&
  sync.heartbeatAt < now - SYNC_STALE_MS;

/**
 * A run as its card reads it: what it did, its series counted once (none on
 * a chain begun before they were), and whether it went quiet
 */
export const runForCard = (sync: StoredSync) => ({
  ...v.parse(ConnectionSyncRunSchema, sync),
  ...(sync.seriesIds && { series: sync.seriesIds.length }),
  stalled: isSyncStalled(sync),
});

/** Later syncs read back past the last synced watch date by this much */
const OVERLAP_MS = 2 * DAY_MS;

const key = (userId: string, service: ConnectionService) =>
  marshall(connectionKey(userId, service));

const runKey = (userId: string, service: ConnectionService) =>
  marshall(syncKey(userId, service));

/** The first sync's "How far back": a day's start, or null for everything */
export type SyncScope = Readonly<{ since: number | null }>;

/**
 * After an unfinished run, carries on from its checkpoint, so a history that
 * keeps failing at some depth still gets further each time.
 */
export const nextSync = (
  now: number,
  syncedThrough: number | null | undefined,
  previous: StoredSync | undefined,
  scope: SyncScope | undefined,
  /** Queued by the nightly cron, not asked for */
  nightly = false,
): StoredSync => {
  const fresh = {
    ...freshSync(now, syncedThrough, scope),
    // Waiting for the play after them, whichever run reads it
    ...(previous?.unfinished && { unfinished: previous.unfinished }),
    // Counted across runs, in a row
    ...(previous?.busy && { busy: previous.busy }),
    // A candidate night's memory (../../connections/candidates.ts)
    ...(previous?.lastFullSweepAt !== undefined && {
      lastFullSweepAt: previous.lastFullSweepAt,
    }),
    // Where the card starts reading: never lower than a run before read
    ...(previous?.latestPlay !== undefined && {
      latestPlay: previous.latestPlay,
    }),
    ...(previous?.shows && { shows: previous.shows }),
    ...(nightly && { nightly }),
  };
  return previous && previous.state !== 'ok'
    ? {
        ...fresh,
        chainId: previous.chainId,
        cursor: previous.cursor,
        films: previous.films,
        // A resumed run stays the kind it began as: its cut-off is that kind's
        ...(previous.full !== undefined && { full: previous.full }),
        invalid: previous.invalid,
        newest: previous.newest,
        notThisShow: previous.notThisShow,
        page: previous.page,
        seriesIds: previous.seriesIds,
        since: previous.since,
        skipped: previous.skipped,
        stopBefore: previous.stopBefore,
        unresolved: previous.unresolved,
        unresolvedOverflow: previous.unresolvedOverflow,
        written: previous.written,
      }
    : fresh;
};

/**
 * A chosen scope stops exactly at its day; otherwise the run reads back to
 * the last synced watch, with the overlap.
 */
const freshSync = (
  now: number,
  syncedThrough: number | null | undefined,
  scope: SyncScope | undefined,
): StoredSync => {
  const runId = randomUUID();
  return {
    chainId: runId,
    error: null,
    films: 0,
    finishedAt: null,
    heartbeatAt: now,
    invalid: 0,
    newest: null,
    notThisShow: 0,
    page: 0,
    requestedAt: now,
    runId,
    seriesIds: [],
    skipped: 0,
    state: 'queued',
    ...(scope && { since: scope.since }),
    stopBefore: scope
      ? scope.since
      : syncedThrough == null
        ? null
        : syncedThrough - OVERLAP_MS,
    strikes: 0,
    unresolved: 0,
    unresolvedOverflow: 0,
    written: 0,
  };
};

type ClaimResult = StoredSync | null;

/**
 * Null while another run holds the claim. The claim also requires the stored
 * run to be the one `connection` saw, so a run that moved on since is never
 * carried on from an older checkpoint.
 */
export const claimSync = async (
  userId: string,
  service: ConnectionService,
  connection: Readonly<{
    latestPlay?: number;
    sync?: StoredSync;
    syncedThrough?: number | null;
  }>,
  /** Only for a first sync the viewer asked for */
  scope?: SyncScope,
  now = Date.now(),
  /** Queued by the nightly cron, not asked for */
  nightly = false,
): Promise<ClaimResult> => {
  const seen = connection.sync;
  const next = nextSync(now, connection.syncedThrough, seen, scope, nightly);
  // A relink kept the plays synced before on the connection (any profile)
  const latestPlay = Math.max(next.latestPlay ?? 0, connection.latestPlay ?? 0);
  const sync = latestPlay > 0 ? { ...next, latestPlay } : next;
  const refused = await transactIf(
    new TransactWriteItemsCommand({
      TransactItems: [
        {
          Put: {
            ConditionExpression: seen
              ? '(NOT (sync.#state IN (:queued, :running)) OR sync.heartbeatAt < :stale) AND sync.runId = :seenRun AND sync.heartbeatAt = :seenBeat'
              : 'attribute_not_exists(pk)',
            ...(seen && {
              ExpressionAttributeNames: { '#state': 'state' },
              ExpressionAttributeValues: marshall({
                ':queued': 'queued',
                ':running': 'running',
                ':seenBeat': seen.heartbeatAt,
                ':seenRun': seen.runId,
                ':stale': now - SYNC_STALE_MS,
              }),
            }),
            // Without a cursor (numbered pages): none sent
            Item: marshall(
              { ...syncKey(userId, service), service, sync, userId },
              { removeUndefinedValues: true },
            ),
            TableName: Resource.Connections.name,
          },
        },
        {
          Update: {
            // Still linked: this claim's run is the one now
            ConditionExpression: 'attribute_exists(pk)',
            ExpressionAttributeValues: marshall({
              ':runId': sync.runId,
              ...(scope && { ':since': scope.since }),
            }),
            Key: key(userId, service),
            TableName: Resource.Connections.name,
            // The first sync's How far back stays for the live pass's page.
            // Asked only while no run and no sync came before (`scopeOf`), so a
            // claim the queue refused leaves nothing behind: the next one's day
            // is the day read
            UpdateExpression: scope
              ? 'SET syncRunId = :runId, firstSince = :since'
              : 'SET syncRunId = :runId',
          },
        },
      ],
    }),
  );
  return refused === null ? sync : null;
};

/**
 * A manual-sync service's session goes when its run ends, done or not:
 * nothing no run needs is kept, and the next Sync now hands over another
 */
const dropSession = (service: ConnectionService) =>
  isManualSync(service) ? ' REMOVE secret, secretExpiresAt' : '';

/** The run's item is still there, and `:runId` still holds its claim */
const HOLDS_CLAIM = 'attribute_exists(pk) AND sync.runId = :runId';
/**
 * ...and the run is still on step `:step`: a second delivery of a step
 * that moved on writes nothing (a run stored before steps were counted is
 * on its first)
 */
const ON_STEP = `${HOLDS_CLAIM} AND (attribute_not_exists(sync.step) OR sync.step = :step)`;
const LINKED_TO_RUN = 'attribute_exists(pk) AND syncRunId = :runId';

/** So a Disconnect's sweep can't miss a review-entry write that lands after it began */
export const claimCheck = (
  userId: string,
  service: ConnectionService,
  runId: string,
) => ({
  ConditionCheck: {
    ConditionExpression: HOLDS_CLAIM,
    ExpressionAttributeValues: marshall({ ':runId': runId }),
    Key: runKey(userId, service),
    TableName: Resource.Connections.name,
  },
});

const update = (
  itemKey: ReturnType<typeof key>,
  condition: string,
  runId: string,
  expression: string,
  values: Readonly<Record<string, unknown>>,
  names?: Readonly<Record<string, string>>,
) => ({
  ConditionExpression: condition,
  ExpressionAttributeNames: names,
  ExpressionAttributeValues: marshall(
    { ':runId': runId, ...values },
    { removeUndefinedValues: true },
  ),
  Key: itemKey,
  TableName: Resource.Connections.name,
  UpdateExpression: expression,
});

/**
 * Writes the run's own item, if `runId` still holds it (and the run is on
 * `step`, when given)
 */
const forRun = (
  userId: string,
  service: ConnectionService,
  runId: string,
  expression: string,
  values: Readonly<Record<string, unknown>>,
  step?: number,
) =>
  writeIf(
    new UpdateItemCommand(
      step === undefined
        ? update(
            runKey(userId, service),
            HOLDS_CLAIM,
            runId,
            expression,
            values,
          )
        : update(runKey(userId, service), ON_STEP, runId, expression, {
            ...values,
            ':step': step,
          }),
    ),
  );

/**
 * Sets the run and changes the connection in one transaction (a run's end),
 * if `runId` still holds both
 */
const forRunAndConnection = async (
  userId: string,
  service: ConnectionService,
  runId: string,
  sync: StoredSync,
  connection: Readonly<{
    expression: string;
    values: Readonly<Record<string, unknown>>;
    names?: Readonly<Record<string, string>>;
  }>,
) =>
  (await transactIf(
    new TransactWriteItemsCommand({
      TransactItems: [
        {
          Update: update(
            runKey(userId, service),
            ON_STEP,
            runId,
            'SET sync = :sync',
            {
              ':step': sync.step ?? 0,
              ':sync': sync,
            },
          ),
        },
        {
          Update: update(
            key(userId, service),
            LINKED_TO_RUN,
            runId,
            connection.expression,
            connection.values,
            connection.names,
          ),
        } satisfies TransactWriteItem,
      ],
    }),
  )) === null;

/**
 * Undoes a claim whose run never got queued: the run before it (or none)
 * is back, so Sync now isn't refused until the claim goes quiet.
 */
export const releaseClaim = (
  userId: string,
  service: ConnectionService,
  runId: string,
  previous: StoredSync | undefined,
) =>
  previous
    ? forRun(userId, service, runId, 'SET sync = :sync', { ':sync': previous })
    : writeIf(
        new DeleteItemCommand({
          ConditionExpression: HOLDS_CLAIM,
          ExpressionAttributeValues: marshall({ ':runId': runId }),
          Key: runKey(userId, service),
          TableName: Resource.Connections.name,
        }),
      );

export const checkpointSync = (
  userId: string,
  service: ConnectionService,
  sync: StoredSync,
  now = Date.now(),
) =>
  forRun(
    userId,
    service,
    sync.runId,
    'SET sync = :sync',
    { ':sync': { ...sync, heartbeatAt: now, state: 'running' } },
    sync.step ?? 0,
  );

/**
 * Moves the run on from `step` before its next step is queued: only one
 * delivery of a step can, so a duplicate never starts a second chain (two
 * runs on one rotating session sign it out). False: another delivery did.
 */
export const advanceStep = (
  userId: string,
  service: ConnectionService,
  runId: string,
  step: number,
) =>
  forRun(
    userId,
    service,
    runId,
    'SET sync.step = :next',
    { ':next': step + 1 },
    step,
  );

/**
 * Puts the run back on `step` when its next step couldn't be queued: SQS's
 * retry of `step` then carries on, rather than finding the run moved on
 * and the chain gone quiet. Only the delivery that moved it on gets here.
 */
export const rewindStep = (
  userId: string,
  service: ConnectionService,
  runId: string,
  step: number,
) =>
  forRun(
    userId,
    service,
    runId,
    'SET sync.step = :back',
    { ':back': step },
    step + 1,
  );

/** On the connection alone: its run id says whether `runId` holds the claim */
export const saveRenewedSecret = (
  userId: string,
  service: ConnectionService,
  runId: string,
  secret: string,
) =>
  writeIf(
    new UpdateItemCommand(
      update(
        key(userId, service),
        LINKED_TO_RUN,
        runId,
        'SET secret = :secret',
        {
          ':secret': secret,
        },
      ),
    ),
  );

export const finishSync = (
  userId: string,
  service: ConnectionService,
  sync: StoredSync,
  previousThrough: number | null | undefined,
  recheckedWith?: number,
  now = Date.now(),
) =>
  forRunAndConnection(
    userId,
    service,
    sync.runId,
    {
      ...sync,
      finishedAt: now,
      heartbeatAt: now,
      // The nights after ask only about candidates until the next one
      ...(sync.full && { lastFullSweepAt: now }),
      state: 'ok',
    },
    {
      expression: `SET lastSyncedAt = :now, syncedThrough = :through, #status = :ok${
        recheckedWith === undefined ? '' : ', recheckedWith = :matcher'
      }${sync.latestPlay === undefined ? '' : ', latestPlay = :latestPlay'}${dropSession(service)}`,
      names: { '#status': 'status' },
      values: {
        ':latestPlay': sync.latestPlay,
        ':matcher': recheckedWith,
        ':now': now,
        ':ok': 'ok',
        // A first sync from a chosen day that found nothing newer still
        // reached that day: the next run must not read the whole history
        ':through':
          Math.max(sync.newest ?? 0, previousThrough ?? 0, sync.since ?? 0) ||
          null,
      },
    },
  );

/** The checkpoint stays, so the next run carries on from it, counters included */
export const failSync = (
  userId: string,
  service: ConnectionService,
  sync: StoredSync,
  error: ConnectionSyncError,
  now = Date.now(),
) => {
  const failed: StoredSync = {
    ...sync,
    error,
    finishedAt: now,
    heartbeatAt: now,
    state: 'failed',
  };
  const signedOut = error === 'signed-out';
  // Only the run, unless the connection changes too
  if (!signedOut && !isManualSync(service)) {
    return forRun(
      userId,
      service,
      sync.runId,
      'SET sync = :sync',
      { ':sync': failed },
      sync.step ?? 0,
    );
  }
  return forRunAndConnection(userId, service, sync.runId, failed, {
    expression: signedOut
      ? `SET #status = :signedOut${dropSession(service)}`
      : dropSession(service).trim(),
    names: signedOut ? { '#status': 'status' } : undefined,
    values: signedOut ? { ':signedOut': 'signed-out' } : {},
  });
};
