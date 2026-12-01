import { isManualSync } from '@tvseri.es/schemas';
import { createLimiter } from '@tvseri.es/utils';

import { queueSync } from '@/lib/connections/request';
import {
  dropExpiredSession,
  holdsLegacySecret,
  type LinkedConnection,
  linkedConnections,
  scrubLegacySecret,
} from '@/lib/db/connections';

/** SQS's longest delay: a service sees scattered visits, not one burst at 04:00 */
const SPREAD_SECONDS = 900;

const nightlyDelay = () => Math.floor(Math.random() * SPREAD_SECONDS);

/** A few thousand connections fit the function's time at this concurrency */
const AT_ONCE = 10;

/**
 * Queues a run for every linked connection. A signed-out session is skipped
 * (only linking again fixes it), and so is one whose first sync the viewer
 * hasn't started: they choose when, and how far back. A manual-sync
 * service is never queued: its token lasts hours, and only the member's
 * Sync now hands over another. A refresh token one sealed before manual
 * sync is deleted on the way, unopened (`scrubbed`): idempotent, so the
 * first night after the release clears every one. So is a handed-over token
 * that has run out (`expired`): one a Connect left with no sync after it,
 * or a run that stalled. A run already queued
 * is busy, not an error. A failed scan throws so EventBridge retries the night; the claims
 * make a second queue harmless.
 */
export const handler = async () => {
  const counts = {
    busy: 0,
    expired: 0,
    failed: 0,
    manual: 0,
    queued: 0,
    scrubbed: 0,
    signedOut: 0,
    waiting: 0,
  };
  const limit = createLimiter(AT_ONCE);
  const queueing: Array<Promise<void>> = [];
  const queueOne = async (connection: LinkedConnection) => {
    try {
      const result = await queueSync(
        connection.userId,
        connection.service,
        connection,
        { delaySeconds: nightlyDelay(), nightly: true },
      );
      counts[result === 'queued' ? 'queued' : 'busy'] += 1;
    } catch (error) {
      counts.failed += 1;
      console.error(
        `[CONNECTION SYNC NIGHTLY] ${connection.service} for ${connection.userId} failed to queue`,
        error,
      );
    }
  };
  try {
    for await (const connection of linkedConnections()) {
      if (isManualSync(connection.service)) {
        counts.manual += 1;
        if (
          holdsLegacySecret(connection) &&
          (await scrubLegacySecret(connection.userId, connection.service))
        ) {
          counts.scrubbed += 1;
        } else if (
          connection.secretExpiresAt !== undefined &&
          connection.secretExpiresAt < Date.now() &&
          (await dropExpiredSession(connection.userId, connection.service))
        ) {
          counts.expired += 1;
        }
        continue;
      }
      if (connection.status === 'signed-out') {
        counts.signedOut += 1;
        continue;
      }
      if (connection.lastSyncedAt === null && !connection.sync) {
        counts.waiting += 1;
        continue;
      }
      queueing.push(limit(() => queueOne(connection)));
    }
  } finally {
    await Promise.all(queueing);
  }
  console.log('[CONNECTION SYNC NIGHTLY]', counts);
  return counts;
};
