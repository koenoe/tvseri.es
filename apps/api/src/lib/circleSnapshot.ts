import { CIRCLE_SNAPSHOT_TTL } from '@tvseri.es/constants';
import type { TasteLevel } from '@tvseri.es/schemas';
import {
  circleStateOf,
  type LibraryEntry,
  toLibraryIds,
} from '@tvseri.es/utils';

import {
  getCacheEntry,
  invalidateCacheItemsAsOf,
  setCacheItemAsOf,
} from '@/lib/db/cache';
import { getFollowing } from '@/lib/db/follow';
import { readLibrary } from '@/lib/library';
import { byClosestMatch, computeTaste } from '@/lib/tasteMatch';
import { createLimiter } from '@/utils/limit';
import { logWarn } from '@/utils/logWarn';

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
  username: string;
}>;

export type CircleSnapshot = Readonly<{
  /** Closest taste match first */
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

/**
 * A follow is written to the Follow table before the snapshot is cleared,
 * but `getFollowing` reads gsi2, which can lag it by a moment: a build that
 * starts within this margin may still miss the new follow, so it may not
 * store what it read.
 */
const INDEX_LAG_MS = 2000;

/** The viewer's snapshot in the Cache table (account deletion removes it too) */
export const circleSnapshotKey = (userId: string) =>
  `circle-snapshot:${userId}`;

const EMPTY: CircleSnapshot = { ids: [], people: [] };

/** The shows a person has in a state Your circle names (not a hidden In progress one) */
const namedShows = (entries: ReadonlyArray<LibraryEntry>) =>
  entries.filter((entry) => circleStateOf(entry) !== null).map(({ id }) => id);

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
    return EMPTY;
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
    people: ranked.map(({ id, level, sharedCount, username }) => ({
      id,
      level,
      sharedCount,
      username,
    })),
  };
};

/**
 * The viewer's snapshot: the stored one, else built and stored. Best-effort
 * storage: a cache failure is a miss, never a failed request; when the
 * build fails, an expired snapshot is served if one is still there.
 */
export const readCircleSnapshot = async (
  viewerId: string,
): Promise<CircleSnapshot> => {
  const key = circleSnapshotKey(viewerId);
  let stale: CircleSnapshot | null = null;
  try {
    const entry = await getCacheEntry<CircleSnapshot>(key);
    // a cleared snapshot (`forgetCircleSnapshot`) is an empty value: a miss
    if (entry?.value) {
      if (!entry.expired) {
        return entry.value;
      }
      stale = entry.value;
    }
  } catch (error) {
    logWarn(`Cache get failed for ${key}`, error);
  }

  const asOf = Date.now();
  let snapshot: CircleSnapshot;
  try {
    snapshot = await buildSnapshot(viewerId);
  } catch (error) {
    if (stale) {
      logWarn(`Serving an expired circle snapshot for ${key}`, error);
      return stale;
    }
    throw error;
  }
  try {
    await setCacheItemAsOf(key, snapshot, asOf, { ttl: CIRCLE_SNAPSHOT_TTL });
  } catch (error) {
    logWarn(`Cache set failed for ${key}`, error);
  }
  return snapshot;
};

/**
 * Clears the viewer's snapshot after a follow or unfollow, so the next read
 * builds it again; a build already under way can't store the old circle
 * (`setCacheItemAsOf`). Best-effort: when it fails, the snapshot runs out
 * with its lifetime.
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
