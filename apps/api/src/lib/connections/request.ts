import {
  type ConnectionService,
  ConnectionServiceSchema,
} from '@tvseri.es/schemas';
import { Resource } from 'sst';
import * as v from 'valibot';

import type { Connection } from '@/lib/db/connections';
import {
  claimSync,
  releaseClaim,
  type SyncScope,
} from '@/lib/db/connections/sync';
import { sendMessage } from '@/lib/sqs';

/**
 * Kept apart from ./sync.ts so Sync now and the nightly cron don't bundle the
 * reader, the matcher and the write path (or their links).
 */

export const ConnectionSyncMessageSchema = v.object({
  runId: v.string(),
  service: ConnectionServiceSchema,
  /**
   * Which of the run's steps this is (absent: the first). SQS may deliver a
   * message twice; the run only takes the step it is on (`advanceStep`)
   */
  step: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0))),
  userId: v.string(),
});
export type ConnectionSyncMessage = Readonly<
  v.InferOutput<typeof ConnectionSyncMessageSchema>
>;

/**
 * "How far back" is the first sync's alone, never a resumed run's: the
 * scope a Sync now asks for, while no sync has run or been asked for
 */
export const scopeOf = (
  connection: Pick<Connection, 'lastSyncedAt' | 'sync'>,
  asked: SyncScope | null,
): SyncScope | undefined =>
  asked && connection.lastSyncedAt === null && !connection.sync
    ? asked
    : undefined;

/**
 * Claims a run and queues it; `busy` while one is queued or running (unless
 * it went quiet), or when the stored run moved on since the snapshot.
 */
export const queueSync = async (
  userId: string,
  service: ConnectionService,
  connection: Pick<Connection, 'latestPlay' | 'sync' | 'syncedThrough'>,
  options: Readonly<{
    /** How long the run waits in the queue first (the nightly spreads them) */
    delaySeconds?: number;
    /** Queued by the nightly cron: a catalogue sweep may ask only about candidates */
    nightly?: boolean;
    /** A first sync's "How far back" */
    scope?: SyncScope;
  }> = {},
): Promise<'busy' | 'queued'> => {
  const { delaySeconds, nightly, scope } = options;
  const sync = await claimSync(
    userId,
    service,
    connection,
    scope,
    undefined,
    nightly,
  );
  if (!sync) {
    return 'busy';
  }
  try {
    await sendMessage(
      Resource.ConnectionSyncQueue.url,
      { runId: sync.runId, service, userId } satisfies ConnectionSyncMessage,
      delaySeconds,
    );
  } catch (error) {
    // A failed release leaves the claim to go quiet: the send's error is the one to report
    await releaseClaim(userId, service, sync.runId, connection.sync).catch(
      () => undefined,
    );
    throw error;
  }
  return 'queued';
};
