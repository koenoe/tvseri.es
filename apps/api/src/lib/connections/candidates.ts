import { createHash } from 'node:crypto';
import { DAY_MS } from '@tvseri.es/utils';

import type { StoredSync } from '@/lib/db/connections';

import type { Listed } from './catalogue';
import type { ShowPlayed, SweepPlan } from './reader';

/**
 * Which catalogue titles a night asks about, for a service with no list of
 * plays whose whole market costs every member the same each night (HBO
 * Max). On most nights a member's run asks only where a play since their
 * last sync can be:
 * - every title of a show on their Continue Watching (it holds the episode
 *   up next, not the ones just finished);
 * - every title of a show they played lately (`SweepPlan.shows`);
 * - every title of a show on their tvseri.es watchlist or In progress that
 *   the service names the same (`SweepPlan.titles`);
 * - every title the catalogue first listed since their last sync.
 * What that leaves out is a show none of those name, started and finished
 * (to its last episode) between two nights, so off Continue Watching by the
 * next: the weekly full sweep reads it. Only a reader that says so reads
 * candidates (`ServiceReader.nightly`); the others read everything nightly.
 */

/**
 * A show played this recently is asked about whole every night. HBO Max
 * drops a title from Continue Watching after 90 days: a show back after
 * longer comes back through the rail
 */
const RECENT_MS = 90 * DAY_MS;

/** Titles first listed this long before the last sync are asked again, as the sync's own overlap */
const OVERLAP_MS = 2 * DAY_MS;

/** A run's UTC day: the nightly runs once a day, minutes after the cron */
const nightOf = (at: number) => Math.floor(at / DAY_MS);

/**
 * The member's own night of the week for the full sweep, so the members'
 * sweeps spread over the week instead of all landing on one night
 */
const sweepNightOf = (userId: string) =>
  createHash('sha256').update(userId).digest().readUInt32BE(0) % 7;

/**
 * Once a week on the member's own night. Counted in nights, not
 * milliseconds: a sweep finishes minutes after the cron, so a week to the
 * millisecond would slip a night. A week without one (a missed night)
 * sweeps the next night.
 */
const fullSweepDue = (
  userId: string,
  lastFullSweepAt: number | undefined,
  now: number,
) => {
  if (lastFullSweepAt === undefined) {
    return true;
  }
  const since = nightOf(now) - nightOf(lastFullSweepAt);
  return since >= 7 || (since > 0 && nightOf(now) % 7 === sweepNightOf(userId));
};

/**
 * Whether a candidate reader's run asks about everything, decided once as
 * it starts: a run the member asked for (a first sync, an admin's Sync
 * now), one with no full sweep on record, and the member's weekly night do.
 * A full sweep reads back to the last one: a show the nights between missed
 * is older than the last synced watch by then.
 */
export const decideSweep = (
  sync: StoredSync,
  {
    syncedThrough,
    userId,
  }: Readonly<{ syncedThrough: number | null | undefined; userId: string }>,
  now: number,
): StoredSync => {
  if (sync.full !== undefined) {
    return sync;
  }
  const { lastFullSweepAt, since } = sync;
  const full =
    !sync.nightly ||
    since !== undefined ||
    syncedThrough == null ||
    fullSweepDue(userId, lastFullSweepAt, now);
  return full &&
    sync.page === 0 &&
    since === undefined &&
    syncedThrough != null &&
    lastFullSweepAt !== undefined
    ? {
        ...sync,
        full,
        stopBefore: Math.min(syncedThrough, lastFullSweepAt) - OVERLAP_MS,
      }
    : { ...sync, full };
};

type Remembered = Readonly<{
  full?: boolean;
  shows?: ReadonlyArray<ShowPlayed>;
}>;

/**
 * A run's plan from what the run decided (`decideSweep`) and the sync
 * remembers. Undecided (a reader that reads everything nightly) is full
 */
export const planOf = (
  sync: Remembered,
  lastSyncedAt: number | null,
  now: number,
  /** The member's watchlist and In progress (`SweepPlan.titles`) */
  titles: ReadonlyArray<string> = [],
): SweepPlan => ({
  full: sync.full ?? true,
  newSince: lastSyncedAt === null ? null : lastSyncedAt - OVERLAP_MS,
  shows: (sync.shows ?? [])
    .filter(({ at }) => at >= now - RECENT_MS)
    .map(({ id }) => id),
  titles,
});

/**
 * The shows remembered with a sweep's added, each at its latest play; a
 * show not played lately is let go, so the list follows the member's
 * recent viewing and never grows past it
 */
export const rememberShows = (
  known: ReadonlyArray<ShowPlayed> = [],
  found: ReadonlyArray<ShowPlayed> = [],
  now: number,
): ShowPlayed[] => {
  const latest = new Map(known.map(({ at, id }) => [id, at]));
  for (const { at, id } of found) {
    latest.set(id, Math.max(latest.get(id) ?? 0, at));
  }
  return [...latest]
    .filter(([, at]) => at >= now - RECENT_MS)
    .map(([id, at]) => ({ at, id }));
};

/** Unless a member's shows say otherwise: a service's own grouping */
type ShowOf<Entry> = (entry: Entry) => string | undefined;

/** Every title, or only the candidates when the plan allows it */
export const candidatesOf = <Entry>(
  listed: ReadonlyArray<Listed<Entry>>,
  showOf: ShowOf<Entry>,
  plan: SweepPlan,
  /** Shows asked about besides the plan's: Continue Watching's, the watchlist's */
  watching: ReadonlySet<string>,
  /** The reader's, for the log */
  label: string,
): ReadonlyArray<Entry> => {
  const { newSince } = plan;
  const all = () => listed.map(({ entry }) => entry);
  if (plan.full || newSince === null) {
    return all();
  }
  if (!listed.some(({ entry }) => showOf(entry) !== undefined)) {
    // A list that names no show (a listing's shape changed) can't place a
    // member's plays: everything is asked rather than miss them, at every
    // member's full cost each night, so it must show in the logs
    console.error(
      `[${label}] the catalogue names no show: asking about every title`,
    );
    return all();
  }
  const shows = new Set([...plan.shows, ...watching]);
  return listed.flatMap(({ entry, seen }) => {
    const show = showOf(entry);
    return seen >= newSince || (show !== undefined && shows.has(show))
      ? [entry]
      : [];
  });
};

/** Each show's latest play, for the sync to remember */
export const showsPlayed = <Play>(
  plays: ReadonlyArray<Play>,
  showOf: (play: Play) => string | undefined,
  dateOf: (play: Play) => number,
): ShowPlayed[] => {
  const latest = new Map<string, number>();
  for (const play of plays) {
    const show = showOf(play);
    if (show !== undefined) {
      latest.set(show, Math.max(latest.get(show) ?? 0, dateOf(play)));
    }
  }
  return [...latest].map(([id, at]) => ({ at, id }));
};
