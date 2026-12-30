import { type ConnectionSummary, isManualSync } from '@tvseri.es/schemas';

import { APP_NAMES } from '@tvseri.es/utils';
import { connectedAppHref } from '@/lib/connections/connectedAppHref';
import { syncStopped } from '@/lib/connections/syncState';
import { andList } from '@/lib/format/list';
import profilePath from '@/lib/routing/profilePath';

import { orderConnections } from './connectionOrder';
import { planSyncStrip } from './syncStrip';

/** Runs older than this aren't summarised as "last night" on Home. */
export const RECENT_SYNC_MS = 24 * 60 * 60 * 1000;

export type SyncProblemKind = 'profile-changed' | 'signed-out' | 'sync-stopped';

/**
 * What Continue watching's title row shows for last night's sync and any
 * service needing attention: the link destination, tone, and exact values for
 * desktop and phone wording.
 */
export type HomeSyncNote =
  | Readonly<{
      count: number;
      firstName: string;
      href: string;
      kind: 'multiple-need-you';
      tone: 'need';
    }>
  | Readonly<{
      href: string;
      kind: 'problem';
      problem: SyncProblemKind;
      serviceName: string;
      tone: 'need';
    }>
  | Readonly<{
      href: string;
      kind: 'synced-and-review';
      reviewTotal: number;
      serviceNames: string;
      syncedAt: number;
      tone: 'calm';
      writtenTotal: number;
    }>
  | Readonly<{
      href: string;
      kind: 'synced';
      serviceNames: string;
      syncedAt: number;
      tone: 'calm';
      writtenTotal: number;
    }>
  | Readonly<{
      href: string;
      kind: 'review';
      reviewTotal: number;
      serviceNames: string;
      tone: 'calm';
    }>
  | Readonly<{
      href: string;
      kind: 'nothing-new';
      syncedAt: number;
      tone: 'calm';
    }>;

export type PlanSyncNoteInput = Readonly<{
  connections: ReadonlyArray<ConnectionSummary>;
  now: number;
  /** Member's saved watch providers (Your services order), matching Connected apps order */
  providers?: ReadonlyArray<Readonly<{ id: number; name: string }>>;
  /** When the member last closed a first sync's strip */
  stripClosedAt?: number;
  username: string;
}>;

const problemOf = (connection: ConnectionSummary): SyncProblemKind | null => {
  if (connection.status === 'signed-out') {
    return 'signed-out';
  }
  if (!syncStopped(connection.sync)) {
    return null;
  }
  return connection.sync?.error === 'profile-changed'
    ? 'profile-changed'
    : 'sync-stopped';
};

const didSyncRecently = (connection: ConnectionSummary, now: number) =>
  connection.sync !== null &&
  connection.sync.state === 'ok' &&
  !connection.sync.stalled &&
  connection.sync.finishedAt !== null &&
  now - connection.sync.finishedAt <= RECENT_SYNC_MS;

/** When the last of them finished */
const lastFinished = (list: ReadonlyArray<ConnectionSummary>) =>
  Math.max(...list.map(({ sync }) => sync?.finishedAt ?? 0));

const namesList = (list: ReadonlyArray<ConnectionSummary>) =>
  andList(list.map(({ service }) => APP_NAMES[service]));

/**
 * Summarises linked connections into one line for Home's Continue watching
 * title row: problems needing action go first (in Connected apps page order),
 * then episodes brought in over the last 24h and open review counts, then a
 * quiet automatic sync. Nothing but a problem while a first sync's strip shows (its run,
 * and the rest of the UTC day it ended: `planSyncStrip`): the note takes
 * over the next day, or once it's closed, on the web and in the app alike.
 */
export function planSyncNote({
  connections,
  now,
  providers = [],
  stripClosedAt,
  username,
}: PlanSyncNoteInput): HomeSyncNote | null {
  if (connections.length === 0) {
    return null;
  }
  const ordered = orderConnections(connections, providers);

  const problems = ordered.flatMap((connection) => {
    const problem = problemOf(connection);
    return problem ? [{ connection, problem }] : [];
  });
  const firstProblem = problems[0];
  if (firstProblem) {
    const { connection, problem } = firstProblem;
    const serviceName = APP_NAMES[connection.service];
    const href = connectedAppHref(connection.service);
    if (problems.length > 1) {
      return {
        count: problems.length,
        firstName: serviceName,
        href,
        kind: 'multiple-need-you',
        tone: 'need',
      };
    }
    return {
      href,
      kind: 'problem',
      problem,
      serviceName,
      tone: 'need',
    };
  }
  // A first sync's strip speaks for the services until its day ends or it's
  // closed; a problem still says so, as the strip doesn't
  if (planSyncStrip({ closedAt: stripClosedAt, connections, now, providers })) {
    return null;
  }

  const withReview = ordered.filter(
    (connection) => connection.unresolvedCount > 0,
  );
  const reviewTotal = withReview.reduce(
    (sum, connection) => sum + connection.unresolvedCount,
    0,
  );
  const firstWithReview = withReview[0];

  const wroteRecently = ordered.filter(
    (connection) =>
      didSyncRecently(connection, now) && (connection.sync?.written ?? 0) > 0,
  );
  const writtenTotal = wroteRecently.reduce(
    (sum, connection) => sum + (connection.sync?.written ?? 0),
    0,
  );

  if (writtenTotal > 0 && reviewTotal > 0 && firstWithReview) {
    return {
      href: connectedAppHref(firstWithReview.service),
      kind: 'synced-and-review',
      reviewTotal,
      serviceNames: namesList(wroteRecently),
      syncedAt: lastFinished(wroteRecently),
      tone: 'calm',
      writtenTotal,
    };
  }

  if (writtenTotal > 0) {
    const single = wroteRecently.length === 1 ? wroteRecently[0] : undefined;
    const historyHref = profilePath(username, 'history');
    return {
      href: single ? `${historyHref}?from=${single.service}-sync` : historyHref,
      kind: 'synced',
      serviceNames: namesList(wroteRecently),
      syncedAt: lastFinished(wroteRecently),
      tone: 'calm',
      writtenTotal,
    };
  }

  if (reviewTotal > 0 && firstWithReview) {
    return {
      href: connectedAppHref(firstWithReview.service),
      kind: 'review',
      reviewTotal,
      serviceNames: namesList(withReview),
      tone: 'calm',
    };
  }

  const recentAutomatic = ordered.filter(
    (connection) =>
      !isManualSync(connection.service) && didSyncRecently(connection, now),
  );
  if (recentAutomatic.length > 0) {
    return {
      href: profilePath(username, 'history'),
      kind: 'nothing-new',
      syncedAt: lastFinished(recentAutomatic),
      tone: 'calm',
    };
  }

  return null;
}
