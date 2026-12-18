import type { ConnectionStatus } from '@tvseri.es/schemas';
import { formatGrouped } from '@tvseri.es/utils';
import {
  formatSinceDay,
  HOW_FAR_BACK,
  SINCE_LINES,
  sinceLine,
} from './syncScope';
import { isSyncing } from './syncState';

/**
 * A pass's own words (`passes-spec` §1.1, §4.1), the web's and the app's:
 * a first sync's arrivals and how far back it reads.
 */
export const PASS_WORDS = {
  broughtIn: {
    empty: 'Series it finds land here.',
    title: 'Brought in',
  },
  /** An opened pass's marks, without the one on its face */
  earlier: 'Earlier',
  /** The status under a pass's name; `lastSync` ends with its moment */
  head: {
    firstRunning: 'First sync running',
    firstToStart: 'First sync to start',
    lastSync: 'Last sync ',
    signedOut: 'Signed out',
    stopped: 'Sync stopped',
    syncing: 'Syncing now',
    waiting: 'Waiting for the first sync',
  },
  /** A row whose service this extension's version can't link yet */
  needsUpdate: 'Needs the extension’s update',
  notConnected: 'Not connected',
  /** The head's button while its sync left entries */
  review: 'Review',
  showMore: 'Show more',
  /** A code is with the extension: the member confirms in its popup */
  waiting: 'Waiting for you in the extension',
} as const;

/** A first sync that hasn't landed: under way, or still to start */
export const firstSyncWords = (sync: ConnectionStatus['sync']): string =>
  isSyncing(sync) ? PASS_WORDS.head.firstRunning : PASS_WORDS.head.firstToStart;

/** The pass while its link lands, before the server shows it */
export const issuingLine = (name: string) => `Connecting ${name}…`;

/** "30 to review" */
export const reviewLine = (count: number) =>
  `${formatGrouped(count)} to review`;

/** "Brought in · 3"; no number on a run from before series were counted */
export const broughtInTitle = (count: number | null) =>
  count === null
    ? PASS_WORDS.broughtIn.title
    : `${PASS_WORDS.broughtIn.title} · ${count}`;

/**
 * A first sync under way, how far back it reads: the day (`at`, worded by
 * the client into `{day}`) or Everything's line, as How far back worded the
 * choice; null for a run that isn't a first sync
 */
export function firstSyncSince(
  sync: Readonly<{ since?: number | null }>,
  {
    everything,
    total,
  }: Readonly<{ everything: string | undefined; total: number | null }>,
): Readonly<{ at: number | null; line: string; title: string }> | null {
  if (sync.since === undefined) {
    return null;
  }
  return {
    at: sync.since,
    line:
      sync.since === null
        ? sinceLine({ kind: 'everything' }, null, total, everything)
        : SINCE_LINES.since,
    title: HOW_FAR_BACK,
  };
}

/** "From {day} to today." with the day on this clock; Everything's line as sent */
export const sinceText = (
  since: Readonly<{ at: number | null; line: string }>,
) =>
  since.at === null
    ? since.line
    : since.line.replace('{day}', formatSinceDay(since.at));

/** Never "No sync has run yet." beside a last sync whose run's record is gone */
export const syncLead = (
  lead: string | null,
  sync: unknown,
  lastSyncedAt: number | null | undefined,
) => (sync === null && lastSyncedAt != null ? null : lead);
