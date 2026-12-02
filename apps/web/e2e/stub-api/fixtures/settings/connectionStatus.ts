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
