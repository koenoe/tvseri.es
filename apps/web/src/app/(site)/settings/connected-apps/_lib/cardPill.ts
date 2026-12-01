import type { ConnectionStatus } from '@tvseri.es/schemas';
import type { PlexState } from '../../_lib/plexState';
import { isLive } from './appState';
import type { ServiceState } from './serviceState';
import { isSyncing } from './serviceSync';

/**
 * A closed card's pill: only what its status line doesn't say. Connected
 * (data is flowing), Unavailable (this browser can't connect), and in the
 * warning tone a problem to see at a glance: Needs you when the member has
 * to act (signed out, a changed profile, a refused URL), Sync stopped when
 * a run stopped on the service's side and the open card says there's
 * nothing to do. Not connected, waiting, a code on screen: none.
 */
export type CardPill = Readonly<{
  tone: 'connected' | 'unavailable' | 'warning';
  word: string;
}> | null;

const CONNECTED: CardPill = { tone: 'connected', word: 'Connected' };
const NEEDS_YOU: CardPill = { tone: 'warning', word: 'Needs you' };
const STOPPED: CardPill = { tone: 'warning', word: 'Sync stopped' };

const stopped = (sync: ConnectionStatus['sync']): boolean =>
  sync !== null &&
  !isSyncing(sync) &&
  (sync.stalled || sync.state === 'failed');

export function serviceCardPill(
  state: ServiceState,
  sync: ConnectionStatus['sync'],
): CardPill {
  if (state === 'unavailable') {
    return { tone: 'unavailable', word: 'Unavailable' };
  }
  if (state === 'signed-out') {
    return NEEDS_YOU;
  }
  if ((state === 'on' || state === 'wait') && stopped(sync)) {
    // the service shows another profile: only the member can switch back
    return sync?.error === 'profile-changed' ? NEEDS_YOU : STOPPED;
  }
  return state === 'on' ? CONNECTED : null;
}

/** Plex's: a refused URL needs a new one; live says Connected */
export function plexCardPill(look: PlexState): CardPill {
  if (look === 'broken') {
    return NEEDS_YOU;
  }
  return isLive(look) ? CONNECTED : null;
}
