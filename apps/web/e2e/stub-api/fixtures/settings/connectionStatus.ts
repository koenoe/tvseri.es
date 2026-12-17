import type { ConnectionStatus } from '@tvseri.es/schemas';

/**
 * A service never linked: every card's status in the e2e world. Its own
 * module, free of the stub's store, so a spec that answers a status itself
 * builds on the same typed body.
 */
export const NOT_CONNECTED: ConnectionStatus = {
  connected: false,
  lastSyncedAt: null,
  latest: null,
  profileName: null,
  recent: [],
  resumeFrom: null,
  status: null,
  sync: null,
  total: null,
  unresolvedCount: 0,
  week: [],
};

/** A link that synced an hour ago, its last run done */
export const linkedStatus = (): ConnectionStatus => {
  const finishedAt = Date.now() - 3_600_000;
  return {
    ...NOT_CONNECTED,
    connected: true,
    lastSyncedAt: finishedAt,
    profileName: 'Sam',
    status: 'ok',
    sync: {
      error: null,
      films: 0,
      finishedAt,
      notThisShow: 0,
      requestedAt: finishedAt - 100_000,
      skipped: 0,
      stalled: false,
      state: 'ok',
      unresolved: 0,
      unresolvedOverflow: 0,
      written: 3,
    },
    total: 120,
  };
};
