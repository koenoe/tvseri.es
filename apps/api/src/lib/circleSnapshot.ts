import { CIRCLE_SNAPSHOT_TTL } from '@tvseri.es/constants';
import type { TasteLevel } from '@tvseri.es/schemas';
import {
  circleStateOf,
  type LibraryEntry,
  shelvesOf,
  toLibraryIds,
} from '@tvseri.es/utils';
import { circleSnapshotKey } from '@/lib/circleSnapshotKey';
import { invalidateCacheItemsAsOf } from '@/lib/db/cache';
import { readThroughStale } from '@/lib/db/cache/readThroughStale';
import { getFollowing } from '@/lib/db/follow';
import { readLibrary } from '@/lib/library';
import { byClosestMatch, computeTaste } from '@/lib/tasteMatch';
import { createLimiter } from '@/utils/limit';
import { logWarn } from '@/utils/logWarn';
import { within } from '@/utils/within';

/**
 * Your circle, once per viewer: the people you follow ranked by taste
 * (closest first, at most 20) and every show they have in a state the show
 * page names (at most 5,000, the closest person's first). Built from one
 * library read per person, kept in the Cache table for a few hours and
 * cleared by a follow or unfollow, so the show page's per-show read is one
 * BatchGetItem and the web's pre-paint hint one GetItem.
 */

export type CirclePersonRank = Readonly<{
  id: string;
  level: TasteLevel | null;
  sharedCount: number;
}>;

export type CircleSnapshot = Readonly<{
  /** Closest taste match first; names are read fresh per view (`getSeriesCircle`) */
  people: ReadonlyArray<CirclePersonRank>;
  ids: ReadonlyArray<number>;
}>;

/** People kept: the line names two, the sheet lists them all */
const CIRCLE_PEOPLE = 20;
/** Follows ranked to find them: as many as the Circle page ranks */
const RANKED_FOLLOWS = 100;
/** The hint's ids at most, as the library hint's */
const MAX_IDS = 5000;
const LIBRARY_CONCURRENCY = 10;
/** A copy past its freshness is still served (and rebuilt behind it) for this long */
const KEEP_SECONDS = 7 * 86_400;
/** One rebuild of a stale snapshot at a time, across Lambdas */
const REBUILD_CLAIM_SECONDS = 60;

/**
 * A follow is written to the Follow table before the snapshot is cleared,
 * but `getFollowing` reads gsi2, which can lag it by a moment: a build that
 * starts within this margin may still miss the new follow, so it may not
 * store what it read.
 */
const INDEX_LAG_MS = 2000;

const VISITOR = { owner: false } as const;

/** The shows a person has in a state Your circle names (not a hidden In progress one) */
const namedShows = (entries: ReadonlyArray<LibraryEntry>) =>
  entries
    .filter((entry) => circleStateOf(shelvesOf(entry, VISITOR)) !== null)
    .map(({ id }) => id);

const buildSnapshot = async (viewerId: string): Promise<CircleSnapshot> => {
  const [{ items: following }, own] = await Promise.all([
    getFollowing({
      options: { limit: RANKED_FOLLOWS },
      skipPendingDeletion: true,
      userId: viewerId,
    }),
    readLibrary(viewerId),
  ]);
  if (following.length === 0) {
    return { ids: [], people: [] };
  }

  const limit = createLimiter(LIBRARY_CONCURRENCY);
  const libraries = await Promise.all(
    following.map((person) => limit(() => readLibrary(person.id))),
  );
  const self = toLibraryIds(own.entries);
  const ranked = following
    .map((person, index) => {
      const entries = libraries[index]?.entries ?? [];
      const taste = computeTaste(self, toLibraryIds(entries));
      return {
        entries,
        id: person.id,
        level: taste.level,
        score: taste.score,
        sharedCount: taste.sharedCount,
        username: person.username,
      };
    })
    .sort(byClosestMatch)
    .slice(0, CIRCLE_PEOPLE);

  const ids = new Set<number>();
  for (const person of ranked) {
    for (const id of namedShows(person.entries)) {
      if (ids.size >= MAX_IDS) {
        break;
      }
      ids.add(id);
    }
  }
  return {
    ids: [...ids],
    people: ranked.map(({ id, level, sharedCount }) => ({
      id,
      level,
      sharedCount,
    })),
  };
};

/**
 * The viewer's snapshot. Fresh: the stored one. Past its freshness: the
 * stored one at once, rebuilt behind it (one Lambda at a time). None (a
 * first visit, or cleared by a follow): built now; with `budgetMs`, null
 * when that takes longer (the build still stores its result for the next
 * read). A build a follow made stale is served but never stored.
 */
export const readCircleSnapshot = async (
  viewerId: string,
  { budgetMs }: Readonly<{ budgetMs?: number }> = {},
): Promise<CircleSnapshot | null> => {
  const reading = readThroughStale(
    circleSnapshotKey(viewerId),
    CIRCLE_SNAPSHOT_TTL,
    KEEP_SECONDS,
    () => buildSnapshot(viewerId),
    { guarded: true, singleFlightSeconds: REBUILD_CLAIM_SECONDS, waitMs: 0 },
  );
  if (budgetMs === undefined) {
    return reading;
  }
  reading.catch((error: unknown) =>
    logWarn(`Building the circle snapshot failed for ${viewerId}`, error),
  );
  const outcome = await within(reading, budgetMs).catch(() => undefined);
  return outcome && !outcome.timedOut ? outcome.value : null;
};

/**
 * Clears the viewer's snapshot after a follow or unfollow, so the next read
 * builds it again; a build already under way can't store the old circle
 * (`guarded`). Best-effort: when it fails, the snapshot runs out with its
 * freshness.
 */
export const forgetCircleSnapshot = async (viewerId: string): Promise<void> => {
  try {
    await invalidateCacheItemsAsOf(
      [circleSnapshotKey(viewerId)],
      Date.now() + INDEX_LAG_MS,
      { ttl: CIRCLE_SNAPSHOT_TTL },
    );
  } catch (error) {
    logWarn(`Clearing the circle snapshot failed for ${viewerId}`, error);
  }
};
