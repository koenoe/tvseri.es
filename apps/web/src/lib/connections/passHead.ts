import type { AppConnectionCard, ConnectionStatus } from '@tvseri.es/schemas';

import { type AppState, passDot } from './appState';
import { PASS_WORDS } from './passWords';
import { passStateOf, type StatusFacts, serviceLook } from './serviceState';
import { isSyncing, syncStopped } from './syncState';

/**
 * The line under a pass's name, the web's and the app's: a few words, as a
 * closed pass holds no more. Why it stopped, the way back and the profile
 * are on the opened pass. Plex's is `plexHeadOf`. Your services' rows have
 * room for the longer words (`serviceStatusOf`).
 */
type Head = AppConnectionCard['status'];

const { head } = PASS_WORDS;

/** A run under way: a first sync, or one of a live link's */
export const runningWords = (state: AppConnectionCard['state']): string =>
  state === 'on' ? head.syncing : head.firstRunning;

/** A linked service's words, and the moment they end with */
function serviceWords(
  state: AppConnectionCard['state'],
  sync: ConnectionStatus['sync'],
  lastSyncedAt: number | null,
): Readonly<{ at: number | null; text: string }> {
  const says = (text: string) => ({ at: null, text });
  if (state === 'none') {
    return says(PASS_WORDS.notConnected);
  }
  if (state === 'signed-out') {
    return says(head.signedOut);
  }
  if (isSyncing(sync)) {
    return says(runningWords(state));
  }
  if (syncStopped(sync)) {
    return says(head.stopped);
  }
  if (state === 'on') {
    return { at: lastSyncedAt, text: head.lastSync };
  }
  return says(sync === null ? head.firstToStart : head.waiting);
}

export function serviceHeadOf(
  facts: StatusFacts | null,
  /** The pass's own look where it differs (the app's dimmed card) */
  look?: AppState,
): Head {
  const state = passStateOf(facts);
  const sync = facts?.sync ?? null;
  const stopped = state !== 'signed-out' && syncStopped(sync);
  return {
    after: null,
    ...serviceWords(state, sync, facts?.lastSyncedAt ?? null),
    // White is data flowing: a stopped one has a bar
    dot: stopped
      ? 'dash'
      : passDot(look ?? serviceLook(state), {
          need: state === 'signed-out',
          running: isSyncing(sync),
        }),
    strong: state === 'on' && !stopped,
  };
}
