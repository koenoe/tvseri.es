import { MAX_EPISODE_RUNTIME, type RestoreWhen } from '@tvseri.es/schemas';

import type { WatchRecord } from './types';

/**
 * A watch record exactly as it was, for a mark that puts it back: the web's
 * Undo of an unmark and the app's, which posts the one its answer carried.
 */
export const restoreOf = (record: WatchRecord): RestoreWhen => ({
  kind: 'restore',
  watchedAt: record.watchedAt,
  // A scope mark stores TMDB's runtime unbounded; the restore takes at most
  // what a batch write stores, or one long record refuses the whole Undo
  ...(record.runtime > 0
    ? { runtime: Math.min(record.runtime, MAX_EPISODE_RUNTIME) }
    : {}),
  ...(record.dateUnknown ? { dateUnknown: true } : {}),
  ...(record.provider ? { provider: record.provider } : {}),
  ...(record.source ? { source: record.source } : {}),
  ...(record.importId ? { importId: record.importId } : {}),
});
