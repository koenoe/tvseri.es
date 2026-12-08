import type { ConnectionSyncError } from '@tvseri.es/schemas';

/**
 * The subset of a connection's sync run (`ConnectionStatus['sync']` or
 * `ConnectionSummary['sync']`) needed to tell whether it is still running or
 * stopped before finishing.
 */
export type SyncRunSummary =
  | Readonly<{
      error: ConnectionSyncError | null;
      stalled: boolean;
      state: 'queued' | 'running' | 'ok' | 'failed';
    }>
  | null
  | undefined;

/**
 * A sync is waiting for its job or reading the service: the card keeps
 * refreshing. A run the API calls stalled (quiet past its stale limit) is
 * over: the card stops asking and Sync now may start the next.
 */
export const isSyncing = (sync: SyncRunSummary): boolean =>
  (sync?.state === 'queued' || sync?.state === 'running') && !sync.stalled;

/**
 * The last run stopped before it finished (failed, or stalled): the card's
 * Sync stopped pill, its status line, Settings' summary and Home's sync note
 * read this one check. A manual-sync service's token running out isn't one:
 * the next Sync now carries on.
 */
export const syncStopped = (sync: SyncRunSummary): boolean =>
  Boolean(sync) &&
  !isSyncing(sync) &&
  (Boolean(sync?.stalled) ||
    (sync?.state === 'failed' && sync.error !== 'expired'));
