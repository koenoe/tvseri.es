import {
  type AttributeValue,
  DeleteItemCommand,
  GetItemCommand,
  PutItemCommand,
  ScanCommand,
  UpdateItemCommand,
} from '@aws-sdk/client-dynamodb';
import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';
import {
  CONNECTION_SERVICES,
  CONNECTION_STATUSES,
  type ConnectionService,
  ConnectionServiceSchema,
  type ConnectionSummary,
  ConnectionSyncRunSchema,
  ConnectionUnresolvedSchema,
} from '@tvseri.es/schemas';
import { Resource } from 'sst';
import * as v from 'valibot';

import { batchGet } from '../batch';
import client from '../client';
import { writeIf } from '../conditional';
import { queryAll } from '../query';
import {
  connectionKey,
  connectionsPk,
  resumeSk,
  SERVICE_PREFIX,
  syncKey,
} from './keys';
import { runForCard } from './sync';

/**
 * A viewer's linked streaming services and their link codes, kept apart from
 * the user record so access stays narrow: the link routes write, the sync
 * worker reads and checkpoints, account deletion clears it.
 *
 * Items (as infra/connections.ts declares them; keys in ./keys.ts):
 * - Connection:        pk `USER#{userId}`, sk `SERVICE#{service}`, with
 *   `syncRunId`: the run that may write its session and finish it
 * - Sync run:          pk `USER#{userId}`, sk `SYNC#{service}` (./sync.ts):
 *   the last run, checkpointed per history page
 * - Link code:         pk `CODE#{code}`,   sk `CODE`, with `ttl` (epoch s)
 * - Live code pointer: pk `USER#{userId}`, sk `LINKCODE`, with `ttl`: one
 *   live code per viewer, so one viewer can't use up the 10,000 codes
 * - Review entry:      pk `USER#{userId}`, sk `UNRESOLVED#{service}#{id}`
 * - Closed entry:      pk `USER#{userId}`, sk `CLOSED#{service}#{id}`, so a
 *   later sync never adds a resolved or dismissed entry again
 * - Review count:      pk `USER#{userId}`, sk `UNRESOLVEDCOUNT#{service}`
 * - Resume point:      pk `USER#{userId}`, sk `RESUME#{service}`: left by
 *   Disconnect (profile, sync position), taken by the next link
 * - Not this show:     pk `USER#{userId}`, sk
 *   `NOTMATCH#{service}#{title key}#{seriesId}`, and the titles a sync
 *   matched per show, sk `MATCHED#{service}#{seriesId}` (./notThisShow.ts);
 *   both outlive a Disconnect
 * - Link attempts:     pk `LINKFAIL#ALL#{hour}` and
 *   `LINKFAIL#ADDR#{address hash}#{hour}`, sk `LINKFAIL`, with `ttl`;
 *   reserved before a code is tried, given back for a right one
 */

const table = () => Resource.Connections.name;

const UnfinishedPlaySchema = v.object({
  episodeNumber: v.number(),
  key: v.string(),
  row: ConnectionUnresolvedSchema.entries.row,
  seasonNumber: v.number(),
  seriesId: v.number(),
  watchedAt: v.number(),
});
export type UnfinishedPlay = Readonly<
  v.InferOutput<typeof UnfinishedPlaySchema>
>;

/**
 * What the card shows plus the run's bookkeeping. Only the run holding
 * `runId` may write, so a stale or duplicate message changes nothing.
 */
const StoredSyncSchema = v.pipe(
  v.object({
    ...ConnectionSyncRunSchema.entries,
    /**
     * Titles whose lookup was busy, newest first: on how many runs in a row,
     * and the last of them. Carried from run to run; cleared once one answers
     */
    busy: v.optional(
      v.array(
        v.object({ key: v.string(), runId: v.string(), runs: v.number() }),
      ),
    ),
    /**
     * The first run's id in a chain of resumed runs: it tags the chain's
     * writes, so a resuming run counts the failed run's work as its own.
     */
    chainId: v.optional(v.string()),
    /** Prime Video's cursor (null: no page after the last read; absent: walk from the first) */
    cursor: v.optional(
      v.nullable(v.object({ page: v.number(), token: v.string() })),
    ),
    /**
     * For a reader whose nights ask only about candidates (HBO Max): this
     * run asks about every title. Decided when the run starts; absent for
     * other readers
     */
    full: v.optional(v.boolean()),
    /** Stamped by every checkpoint: a run quiet past the stale limit is dead */
    heartbeatAt: v.number(),
    /** Counted for the logs, not shown */
    invalid: v.optional(v.number(), 0),
    /** When the member's last full sweep finished. Carried from run to run */
    lastFullSweepAt: v.optional(v.number()),
    /**
     * The newest play the connection's runs read, hand marks included
     * (dated when marked, so newer than `newest`): where the card starts
     * reading its plays. Carried from run to run
     */
    latestPlay: v.optional(v.number()),
    newest: v.nullable(v.number()),
    /** Queued by the nightly cron, not asked for */
    nightly: v.optional(v.boolean()),
    page: v.number(),
    /** Set once the history is read: the review re-check's cursor (null: from the first) */
    recheckFrom: v.optional(v.nullable(v.string())),
    runId: v.string(),
    /**
     * The series this chain wrote episodes of, each once: the card's
     * `series`. Absent on a chain begun before they were counted, which
     * then counts none rather than a part
     */
    seriesIds: v.optional(v.array(v.number())),
    /**
     * A catalogue sweep's shows (the service's own ids) the member played
     * lately, each with its latest play: asked about whole on the nights
     * between full sweeps. Carried from run to run
     */
    shows: v.optional(v.array(v.object({ at: v.number(), id: v.string() }))),
    /**
     * Steps in a row that ran out of time with nothing kept (a history
     * built whole each step): too many is the service too slow to read
     */
    stalls: v.optional(v.number()),
    /** The step the run is on (absent: the first); see `advanceStep` */
    step: v.optional(v.number()),
    /** Entries watched before this are not read (null: the whole history) */
    stopBefore: v.nullable(v.number()),
    /** Refusals in a row (429/5xx); the third fails the run */
    strikes: v.number(),
    /**
     * Unfinished plays not yet suggested for review, newest first: the play
     * after one may come in a later page or run. Carried from run to run.
     */
    unfinished: v.optional(v.array(UnfinishedPlaySchema)),
  }),
  v.transform((sync) => ({ ...sync, chainId: sync.chainId ?? sync.runId })),
);
export type StoredSync = Readonly<v.InferOutput<typeof StoredSyncSchema>>;

const ConnectionSchema = v.object({
  createdAt: v.number(),
  /**
   * How far back this link's first sync read: its day, or null for
   * Everything; absent before a first sync asked (a link made again starts
   * over, as a relink writes the connection anew)
   */
  firstSince: v.optional(v.nullable(v.number())),
  lastSyncedAt: v.nullable(v.number()),
  latestEpisodeTitle: v.nullable(v.string()),
  /**
   * The newest play any run of this service read, kept by each finished run
   * and across a relink or Disconnect (whatever the profile): the card's
   * plays are no newer
   */
  latestPlay: v.optional(v.number()),
  latestTitle: v.nullable(v.string()),
  latestWatchedAt: v.nullable(v.number()),
  profileId: v.string(),
  profileName: v.nullable(v.string()),
  /** The `MATCHER_VERSION` open review entries were last re-checked with */
  recheckedWith: v.optional(v.number()),
  /**
   * Envelope-encrypted (`sealedSecret` in @tvseri.es/utils). Never logged. A
   * manual-sync service has one only from a Sync now until its run ends
   */
  secret: v.optional(v.string()),
  /** When a manual-sync service's handed-over token runs out (epoch ms) */
  secretExpiresAt: v.optional(v.number()),
  service: ConnectionServiceSchema,
  /** `signed-out`: the service refused the session; linking again fixes it */
  status: v.picklist(CONNECTION_STATUSES),
  /** Joined from the run's own item (`getConnection`), never stored here */
  sync: v.optional(StoredSyncSchema),
  /** The next sync reads back to this, with an overlap */
  syncedThrough: v.optional(v.nullable(v.number())),
  total: v.nullable(v.number()),
  /** The linking browser's user agent; reads send it (null: Chrome's) */
  userAgent: v.fallback(v.nullable(v.string()), null),
  userId: v.string(),
  via: v.string(),
});
export type Connection = Readonly<v.InferOutput<typeof ConnectionSchema>>;

/** The connection item as stored: the run is on its own item */
const StoredConnectionSchema = v.omit(ConnectionSchema, ['sync']);

type NewConnection = Omit<Connection, 'sync' | 'syncedThrough'>;

/** What Disconnect leaves: no session, nothing the card shows */
const ResumeSchema = v.object({
  latestPlay: v.optional(v.number()),
  profileId: v.string(),
  recheckedWith: v.optional(v.number()),
  syncedThrough: v.optional(v.nullable(v.number())),
});
type Resume = Readonly<v.InferOutput<typeof ResumeSchema>>;

const resumeKey = (userId: string, service: ConnectionService) =>
  marshall({ pk: connectionsPk(userId), sk: resumeSk(service) });

const getResume = async (
  userId: string,
  service: ConnectionService,
): Promise<Resume | null> => {
  const found = await client.send(
    new GetItemCommand({ Key: resumeKey(userId, service), TableName: table() }),
  );
  const parsed = found.Item
    ? v.safeParse(ResumeSchema, unmarshall(found.Item))
    : null;
  return parsed?.success ? parsed.output : null;
};

/** Deletes the run's own item; the run it held, if any */
const deleteSyncRun = async (userId: string, service: ConnectionService) =>
  syncOf(
    (
      await client.send(
        new DeleteItemCommand({
          Key: marshall(syncKey(userId, service)),
          ReturnValues: 'ALL_OLD',
          TableName: table(),
        }),
      )
    ).Attributes,
  );

/**
 * Where the card's plays end, from everything a connection (or what
 * Disconnect kept of it) knows: its runs' newest plays and how far they read
 */
const latestPlayOf = (
  ...known: ReadonlyArray<
    | Readonly<{
        latestPlay?: number;
        syncedThrough?: number | null;
        sync?: Readonly<{ latestPlay?: number; newest: number | null }>;
      }>
    | null
    | undefined
  >
): number | undefined =>
  Math.max(
    0,
    ...known.flatMap((each) => [
      each?.latestPlay ?? 0,
      each?.syncedThrough ?? 0,
      each?.sync?.latestPlay ?? 0,
      each?.sync?.newest ?? 0,
    ]),
  ) || undefined;

/**
 * Linking the same profile again keeps the sync position, so the next sync
 * doesn't re-read the whole history; after a Disconnect too, from its resume
 * point. Only a live connection keeps `lastSyncedAt` (and with it the first
 * sync's How far back, the line on its pass), so a fresh link gets its one
 * Sync now. A running sync loses its claim.
 */
export const saveConnection = async (
  connection: NewConnection,
): Promise<void> => {
  const { service, userId } = connection;
  const existing = await getConnection(userId, service);
  const previous = existing ?? (await getResume(userId, service));
  const sameProfile = previous?.profileId === connection.profileId;
  // The run goes first: one still going can't write to the new link
  await deleteSyncRun(userId, service);
  await client.send(
    new PutItemCommand({
      Item: marshall(
        {
          ...connection,
          ...(sameProfile && {
            syncedThrough: previous.syncedThrough ?? null,
          }),
          ...(existing &&
            sameProfile && {
              firstSince: existing.firstSince,
              lastSyncedAt: existing.lastSyncedAt,
            }),
          // The plays already synced stay on the card, whatever the profile
          latestPlay: latestPlayOf(previous),
          // The review list outlives a relink and a Disconnect, and so does
          // its re-check
          recheckedWith: previous?.recheckedWith ?? connection.recheckedWith,
          ...connectionKey(userId, service),
        },
        { removeUndefinedValues: true },
      ),
      TableName: table(),
    }),
  );
  if (!existing && previous) {
    await client.send(
      new DeleteItemCommand({
        Key: resumeKey(userId, service),
        TableName: table(),
      }),
    );
  }
};

/**
 * A manual-sync service's Sync now: only the session changes, so the syncs
 * carry on where they got to and a run under way keeps its claim (it reads
 * the new session at its next step). False when there's no connection to
 * the same profile: that's a fresh link (`saveConnection`).
 */
export const renewConnection = (
  connection: Readonly<
    Pick<
      Connection,
      'profileId' | 'profileName' | 'service' | 'userAgent' | 'userId'
    > & { secret: string; secretExpiresAt: number }
  >,
): Promise<boolean> =>
  writeIf(
    new UpdateItemCommand({
      ConditionExpression: 'attribute_exists(pk) AND profileId = :profileId',
      ExpressionAttributeNames: { '#status': 'status' },
      ExpressionAttributeValues: marshall({
        ':expiresAt': connection.secretExpiresAt,
        ':ok': 'ok',
        ':profileId': connection.profileId,
        ':profileName': connection.profileName,
        ':secret': connection.secret,
        ':userAgent': connection.userAgent,
      }),
      Key: marshall(connectionKey(connection.userId, connection.service)),
      TableName: table(),
      UpdateExpression:
        'SET secret = :secret, secretExpiresAt = :expiresAt, profileName = :profileName, userAgent = :userAgent, #status = :ok',
    }),
  );

const SyncItemSchema = v.object({ sync: StoredSyncSchema });

/** The run a sync item holds, if it is one */
const syncOf = (item: Record<string, AttributeValue> | undefined) => {
  const parsed = item ? v.safeParse(SyncItemSchema, unmarshall(item)) : null;
  return parsed?.success ? parsed.output.sync : undefined;
};

export const getConnection = async (
  userId: string,
  service: ConnectionService,
  /** A claim pins the run it read; a run reads the claim it was queued with */
  consistent = false,
): Promise<Connection | null> => {
  const connectionSk = connectionKey(userId, service).sk;
  const items = await batchGet(
    table(),
    [
      marshall(connectionKey(userId, service)),
      marshall(syncKey(userId, service)),
    ],
    { ConsistentRead: consistent },
  );
  const item = items.find((found) => found.sk?.S === connectionSk);
  if (!item) {
    return null;
  }
  // v.object drops the keys (pk, sk) and anything the worker adds later
  const stored = v.parse(StoredConnectionSchema, unmarshall(item));
  const sync = syncOf(items.find((found) => found !== item));
  return { ...stored, ...(sync && { sync }) };
};

/**
 * Removes the stored session. The review list and where the sync got to
 * stay (the resume point), so linking the same profile again carries on
 * rather than reading the whole history; account deletion clears them.
 * Whether there was one to remove.
 */
export const deleteConnection = async (
  userId: string,
  service: ConnectionService,
): Promise<boolean> => {
  // The run first: a run going on can't write after the connection went
  const run = await deleteSyncRun(userId, service);
  const { Attributes } = await client.send(
    new DeleteItemCommand({
      Key: marshall(connectionKey(userId, service)),
      ReturnValues: 'ALL_OLD',
      TableName: table(),
    }),
  );
  const old = Attributes ? unmarshall(Attributes) : null;
  const resume = old
    ? v.safeParse(ResumeSchema, {
        ...old,
        latestPlay: latestPlayOf(
          old as Parameters<typeof latestPlayOf>[0],
          run && { sync: run },
        ),
      })
    : null;
  if (resume?.success) {
    await client.send(
      new PutItemCommand({
        Item: {
          ...marshall(resume.output, { removeUndefinedValues: true }),
          ...resumeKey(userId, service),
        },
        TableName: table(),
      }),
    );
  }
  return old !== null;
};

const LinkedSchema = v.object({
  lastSyncedAt: v.optional(v.nullable(v.number()), null),
  latestPlay: v.optional(v.number()),
  secretExpiresAt: v.optional(v.number()),
  service: ConnectionServiceSchema,
  status: v.picklist(CONNECTION_STATUSES),
  /** Joined from the run's own item (`linkedConnections`) */
  sync: v.optional(StoredSyncSchema),
  syncedThrough: v.optional(v.nullable(v.number())),
  userId: v.string(),
});

export type LinkedConnection = Readonly<v.InferOutput<typeof LinkedSchema>>;

const StoredLinkedSchema = v.omit(LinkedSchema, ['sync']);

/**
 * Deletes a manual-sync service's handed-over token once it has run out:
 * one a Connect left with no sync after it, or a run that stalled. A run
 * still holding it would fail on it anyway. Idempotent: only while it's
 * still that one, and run out
 */
export const dropExpiredSession = (
  userId: string,
  service: ConnectionService,
  now = Date.now(),
): Promise<boolean> =>
  writeIf(
    new UpdateItemCommand({
      ConditionExpression: 'secretExpiresAt < :now',
      ExpressionAttributeValues: marshall({ ':now': now }),
      Key: marshall(connectionKey(userId, service)),
      TableName: table(),
      UpdateExpression: 'REMOVE secret, secretExpiresAt',
    }),
  );

/**
 * A scan, once a night: an index for one reader would cost more than it
 * saves. Known growth cost: it also reads every closed marker, which are kept
 * until the account goes so a later sync never adds a closed entry again.
 * Each connection comes with its run (`SYNC#` items, joined here).
 */
export async function* linkedConnections(): AsyncGenerator<LinkedConnection> {
  const connections: Array<Record<string, unknown>> = [];
  const runs = new Map<string, StoredSync>();
  const runKey = (userId: unknown, service: unknown) =>
    `${String(userId)}#${String(service)}`;
  let start: Record<string, AttributeValue> | undefined;
  do {
    // A command per page, as queryPages does (paginateScan needs the SDK's
    // own client class)
    const page = await client.send(
      new ScanCommand({
        ExclusiveStartKey: start,
        ExpressionAttributeNames: { '#status': 'status' },
        ExpressionAttributeValues: marshall({
          ':service': 'SERVICE#',
          ':sync': 'SYNC#',
        }),
        FilterExpression: 'begins_with(sk, :service) OR begins_with(sk, :sync)',
        // What the claim needs too, so it reads no connection again (a scan
        // pays for whole items whatever it projects)
        ProjectionExpression:
          'sk, userId, service, #status, sync, syncedThrough, latestPlay, lastSyncedAt, secretExpiresAt',
        TableName: table(),
      }),
    );
    for (const item of page.Items ?? []) {
      if (item.sk?.S?.startsWith('SYNC#')) {
        const sync = syncOf(item);
        const raw = unmarshall(item);
        if (sync) {
          runs.set(runKey(raw.userId, raw.service), sync);
        }
      } else {
        connections.push(unmarshall(item));
      }
    }
    start = page.LastEvaluatedKey;
  } while (start);
  for (const raw of connections) {
    const parsed = v.safeParse(StoredLinkedSchema, raw);
    if (!parsed.success) {
      // A connection the nightly can't claim: say whose (never its data)
      console.error(
        `[CONNECTIONS] unreadable connection skipped | User: ${String(raw.userId)} | Service: ${String(raw.service)}`,
      );
      continue;
    }
    const sync = runs.get(runKey(parsed.output.userId, parsed.output.service));
    yield { ...parsed.output, ...(sync && { sync }) };
  }
}

const SummaryServiceRowSchema = v.object({
  createdAt: v.optional(v.nullable(v.number()), null),
  /** Absent where no first sync asked: not Everything (null) */
  firstSince: v.optional(v.nullable(v.number())),
  lastSyncedAt: v.optional(v.nullable(v.number()), null),
  profileName: v.optional(v.nullable(v.string()), null),
  service: ConnectionServiceSchema,
  status: v.picklist(CONNECTION_STATUSES),
  syncedThrough: v.optional(v.nullable(v.number()), null),
  total: v.optional(v.nullable(v.number()), null),
});

const UNRESOLVED_COUNT_PREFIX = 'UNRESOLVEDCOUNT#';
const SYNC_PREFIX = 'SYNC#';

/**
 * Every linked service of the viewer in two small DynamoDB queries (`SERVICE#`
 * + `SYNC#` without `secret`, and `UNRESOLVEDCOUNT#`), sorted in
 * `CONNECTION_SERVICES` order.
 */
export const listConnectionSummaries = async (
  userId: string,
): Promise<ReadonlyArray<ConnectionSummary>> => {
  const pk = connectionsPk(userId);
  const [rows, countRows] = await Promise.all([
    queryAll<Record<string, unknown>>({
      // `total` is a DynamoDB reserved word
      ExpressionAttributeNames: { '#status': 'status', '#total': 'total' },
      ExpressionAttributeValues: marshall({
        ':from': SERVICE_PREFIX,
        ':pk': pk,
        ':to': `${SYNC_PREFIX}~`,
      }),
      KeyConditionExpression: 'pk = :pk AND sk BETWEEN :from AND :to',
      ProjectionExpression:
        'sk, service, #status, createdAt, firstSince, lastSyncedAt, profileName, sync, syncedThrough, #total',
      TableName: table(),
    }),
    queryAll<{ sk?: unknown; open?: unknown }>({
      ExpressionAttributeNames: { '#open': 'open' },
      ExpressionAttributeValues: marshall({
        ':pk': pk,
        ':prefix': UNRESOLVED_COUNT_PREFIX,
      }),
      KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
      ProjectionExpression: 'sk, #open',
      TableName: table(),
    }),
  ]);

  const counts = new Map<ConnectionService, number>();
  for (const row of countRows) {
    if (typeof row.sk !== 'string') continue;
    const service = row.sk.slice(UNRESOLVED_COUNT_PREFIX.length);
    if (v.is(ConnectionServiceSchema, service)) {
      counts.set(service, Math.max(0, Number(row.open) || 0));
    }
  }

  const runs = new Map<ConnectionService, StoredSync>();
  const services = new Map<
    ConnectionService,
    v.InferOutput<typeof SummaryServiceRowSchema>
  >();
  for (const row of rows) {
    const sk = typeof row.sk === 'string' ? row.sk : '';
    if (sk.startsWith(SYNC_PREFIX)) {
      const service = sk.slice(SYNC_PREFIX.length);
      const parsed = v.safeParse(SyncItemSchema, row);
      if (v.is(ConnectionServiceSchema, service) && parsed.success) {
        runs.set(service, parsed.output.sync);
      }
    } else if (sk.startsWith(SERVICE_PREFIX)) {
      const parsed = v.safeParse(SummaryServiceRowSchema, row);
      if (parsed.success) {
        services.set(parsed.output.service, parsed.output);
      }
    }
  }

  return CONNECTION_SERVICES.flatMap((service): ConnectionSummary[] => {
    const row = services.get(service);
    if (!row) return [];
    const sync = runs.get(service);
    return [
      {
        ...(row.firstSince !== undefined && { firstSince: row.firstSince }),
        lastSyncedAt: row.lastSyncedAt,
        linkedAt: row.createdAt,
        profileName: row.profileName,
        // As the card's status: only before the first sync on a link made again
        resumeFrom:
          row.lastSyncedAt === null && !sync ? row.syncedThrough : null,
        service,
        status: row.status,
        sync: sync
          ? { ...runForCard(sync), nightly: Boolean(sync.nightly) }
          : null,
        total: row.total,
        unresolvedCount: counts.get(service) ?? 0,
      },
    ];
  });
};
