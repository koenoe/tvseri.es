import { CIRCLE_SNAPSHOT_TTL } from '@tvseri.es/constants';
import type { TasteLevel } from '@tvseri.es/schemas';
import {
  circleStateOf,
  type LibraryEntry,
  shelvesOf,
  toLibraryIds,
} from '@tvseri.es/utils';
import { circleSnapshotKey } from '@/lib/circleSnapshotKey';
import { deleteExistingCacheItems } from '@/lib/db/cache';
import {
  readStoredEntry,
  readThroughStale,
} from '@/lib/db/cache/readThroughStale';
import { getFollowing } from '@/lib/db/follow';
import { readLibrary } from '@/lib/library';
import { byClosestMatch, computeTaste } from '@/lib/tasteMatch';
import { createLimiter } from '@/utils/limit';
import { logWarn } from '@/utils/logWarn';

/**
 * Your circle, once per viewer: the people you follow ranked by taste
 * (closest first, at most 20) and every show they have in a state the show
 * page names (at most 5,000, the closest person's first). Built from one
 * library read per person, by the web's hint read (never on a page's
 * path), kept in the Cache table for a few hours and cleared by a follow or
 * unfollow, so the show page's per-show read is a GetItem and two
 * BatchGetItems.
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
/**
 * Follows ranked to find them, at most: as many as the Circle page ranks
 * (past 100 follows the closest matches among the 100 newest)
 */
const RANKED_FOLLOWS = 100;
/** The hint's ids at most, as the library hint's */
const MAX_IDS = 5000;
const LIBRARY_CONCURRENCY = 10;
/** A copy past its freshness is still served (and rebuilt behind it) for this long */
const KEEP_SECONDS = 7 * 86_400;
/** One rebuild of a stale snapshot at a time, across Lambdas */
const REBUILD_CLAIM_SECONDS = 60;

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

const refresh = (viewerId: string) =>
  readThroughStale(
    circleSnapshotKey(viewerId),
    CIRCLE_SNAPSHOT_TTL,
    KEEP_SECONDS,
    () => buildSnapshot(viewerId),
    { singleFlightSeconds: REBUILD_CLAIM_SECONDS, waitMs: 0 },
  );

/**
 * The snapshot for the show page's own read, which never builds one: none
 * (a first visit, or cleared by a follow) is null; a stale one is served at
 * once and refreshed behind it (one Lambda at a time; on Lambda a refresh
 * may end in a later invocation, the environment freezing once the handler
 * returns, and a lost one is retried by the next read).
 */
export const peekCircleSnapshot = async (
  viewerId: string,
): Promise<CircleSnapshot | null> => {
  const stored = await readStoredEntry<CircleSnapshot>(
    circleSnapshotKey(viewerId),
  );
  if (!stored) {
    return null;
  }
  return stored.freshUntil > Date.now() ? stored.value : refresh(viewerId);
};

/** Builds in flight on this instance, one per viewer */
const building = new Map<string, Promise<CircleSnapshot>>();

/**
 * The snapshot for the hint's read (`GET /me/circle-ids`, once per session
 * after hydration, off the page's path): built now when there is none, one
 * build per viewer however many calls overlap; a stale one served at once
 * and refreshed behind it.
 */
export const readCircleSnapshot = (
  viewerId: string,
): Promise<CircleSnapshot> => {
  const pending =
    building.get(viewerId) ??
    refresh(viewerId).finally(() => building.delete(viewerId));
  building.set(viewerId, pending);
  return pending;
};

/**
 * Clears the viewer's snapshot after a follow or unfollow: the show page
 * has no circle until the hint's next read builds it again (the web
 * forgets its hint on the same follow, so that is the next show page).
 * Best-effort: when it fails, the snapshot runs out with its freshness.
 */
export const forgetCircleSnapshot = async (viewerId: string): Promise<void> => {
  try {
    await deleteExistingCacheItems([circleSnapshotKey(viewerId)]);
  } catch (error) {
    logWarn(`Clearing the circle snapshot failed for ${viewerId}`, error);
  }
};
