import type { ConnectionStatus } from '@tvseri.es/schemas';

import type { PlexState } from '../../_lib/plexState';
import type { ServiceState } from './serviceState';
import { asksHowFarBack, isSyncing } from './serviceSync';

/** The next step a row offers before it is opened */
export type TrailAction = 'connect-again' | 'new-url' | 'sync-now';

/**
 * A row's right side, beside its toggle: the one next step (only while the
 * row is shut: the open body holds the same action), else what the app is
 * doing (a run's progress, a sync that didn't finish), else this week's
 * episodes and what waits for review. Pure, so every state is tested
 * without rendering the row.
 */
export type RowTrail =
  | Readonly<{ action: TrailAction; kind: 'action' }>
  | Readonly<{ kind: 'none' }>
  | Readonly<{ kind: 'queued' }>
  | Readonly<{ kind: 'running'; written: number }>
  | Readonly<{ kind: 'warn'; review: number }>
  | Readonly<{
      kind: 'facts';
      review: number;
      /** Episodes marked in the last seven days */
      week: number;
    }>;

const NONE: RowTrail = { kind: 'none' };

/** A count shown only when there is one: zero and unknown say nothing */
const factsOf = (week: number | null, review: number): RowTrail =>
  (week ?? 0) > 0 || review > 0
    ? { kind: 'facts', review, week: week ?? 0 }
    : NONE;

type ServiceTrailFacts = Readonly<{
  open: boolean;
  /** The review list's open entries as they stand */
  review: number;
  state: ServiceState;
  sync: ConnectionStatus['sync'];
  /** canSyncNow: the first sync, or an admin */
  syncNow: boolean;
  /** This week's episodes; null until the browser knows its day */
  week: number | null;
}>;

/** What a service's row says on its right */
export function serviceTrail({
  open,
  review,
  state,
  sync,
  syncNow,
  week,
}: ServiceTrailFacts): RowTrail {
  if (state === 'signed-out') {
    return open ? NONE : { action: 'connect-again', kind: 'action' };
  }
  if (state !== 'wait' && state !== 'on') {
    return NONE;
  }
  // the first sync's own question (How far back) is in the body
  if (asksHowFarBack(syncNow, state === 'wait', sync)) {
    return open ? NONE : { action: 'sync-now', kind: 'action' };
  }
  if (sync && isSyncing(sync)) {
    return sync.state === 'queued'
      ? { kind: 'queued' }
      : { kind: 'running', written: sync.written };
  }
  if (sync && (sync.stalled || sync.state === 'failed')) {
    return { kind: 'warn', review };
  }
  return state === 'on' ? factsOf(week, review) : factsOf(null, review);
}

type PlexTrailFacts = Readonly<{
  open: boolean;
  state: PlexState;
  week: number | null;
}>;

/** What the Plex row says on its right */
export function plexTrail({ open, state, week }: PlexTrailFacts): RowTrail {
  if (state === 'broken') {
    return open ? NONE : { action: 'new-url', kind: 'action' };
  }
  return state === 'on' ? factsOf(week, 0) : NONE;
}
