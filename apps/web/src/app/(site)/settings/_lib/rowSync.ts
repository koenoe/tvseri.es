import type { ConnectionService } from '@tvseri.es/schemas';

import { serviceCardPill } from '../connected-apps/_lib/cardPill';
import { serviceStateFrom } from '../connected-apps/_lib/serviceState';
import type { ServiceStatuses } from './connectedAppsLine';

/**
 * How a sync line reads: `problem` in the warning red (the cards' warning
 * pills), `syncing` with the brand dot, `waiting` with the dashed ring,
 * `quiet` with the plain ring (it syncs, but there's nothing to see here)
 */
export type RowSyncTone = 'problem' | 'quiet' | 'syncing' | 'waiting';

/**
 * A connectable service's line in Your services, read on the server from the
 * statuses Connected apps' cards read (small, so it crosses to the client
 * whole): linked, with its words, or not linked yet
 */
export type RowSyncFact =
  | Readonly<{ linked: false }>
  | Readonly<{ linked: true; tone: RowSyncTone; words: string }>;

export type RowSyncFacts = Readonly<
  Partial<Record<ConnectionService, RowSyncFact>>
>;

/** Why a card says Needs you, after the pill's words */
const NEEDS_YOU_WHY = {
  'profile-changed': 'other profile',
  'signed-out': 'signed out',
} as const;

const linkedFact = (
  status: NonNullable<ServiceStatuses[ConnectionService]>,
): RowSyncFact => {
  const state = serviceStateFrom(status, false, 'present');
  const pill = serviceCardPill(state, status.sync);
  if (pill?.tone === 'warning') {
    const why =
      state === 'signed-out'
        ? NEEDS_YOU_WHY['signed-out']
        : pill.word === 'Needs you'
          ? NEEDS_YOU_WHY['profile-changed']
          : null;
    return {
      linked: true,
      tone: 'problem',
      words: why ? `${pill.word} · ${why}` : pill.word,
    };
  }
  if (state === 'wait') {
    return { linked: true, tone: 'waiting', words: 'First sync to start' };
  }
  // Seam for feat/manual-sync: a manual-sync service (`isManualSync`) never
  // says Syncing, as nothing runs at night. Its line is "Manual · last synced
  // <date>" in the quiet tone, never red (an old date is normal)
  const { profileName } = status;
  return {
    linked: true,
    tone: 'syncing',
    words: profileName ? `Syncing · ${profileName}` : 'Syncing',
  };
};

/**
 * Each connectable service's line, from the same statuses the cards read. A
 * status that didn't load is left out: the row then says nothing rather
 * than guess.
 */
export function rowSyncFacts(statuses: ServiceStatuses): RowSyncFacts {
  const facts: Partial<Record<ConnectionService, RowSyncFact>> = {};
  for (const [service, status] of Object.entries(statuses) as Array<
    [ConnectionService, ServiceStatuses[ConnectionService]]
  >) {
    if (status) {
      facts[service] = status.connected
        ? linkedFact(status)
        : { linked: false };
    }
  }
  return facts;
}

/**
 * A linked service's line where it stands: one Where to watch can't show in
 * the region (BBC iPlayer in the Netherlands) still syncs, and says why it
 * shows nothing; a problem keeps its own words, as that's what to act on.
 * `place`: the country as a sentence says it ("the Netherlands").
 */
export function rowSyncLine(
  fact: Extract<RowSyncFact, Readonly<{ linked: true }>>,
  inRegion: boolean,
  place: string,
): Readonly<{ tone: RowSyncTone; words: string }> {
  if (inRegion || fact.tone === 'problem') {
    return { tone: fact.tone, words: fact.words };
  }
  return {
    tone: 'quiet',
    words: `${fact.words} · not on Where to watch in ${place}`,
  };
}
