import type {
  CirclePeople,
  CircleRow,
  TasteIds,
  User,
  WatchingNow,
} from '@tvseri.es/schemas';
import {
  createLimiter,
  type LibraryEntry,
  toLibraryIds,
} from '@tvseri.es/utils';
import { type FollowUser, getFollowers, getFollowing } from '@/lib/db/follow';
import { readLibrary } from '@/lib/library';
import { byClosestMatch, computeTaste } from '@/lib/tasteMatch';
import { readWatchingNowMany } from '@/lib/watchingNow';

/**
 * The owner's Circle: everyone you follow, ranked by taste match, then
 * everyone who follows you, newest first. Someone who is both is the same
 * row in both lists, read once. One library read per person (two Queries of
 * their Lists partition) for the level, shared count and the proof line's
 * titles; what they are watching is their Up next's first series, read as
 * the follow lists read it (`readWatchingNowMany`).
 */

/** Rows at most in each list, the most recent; more is `capped` */
const CIRCLE_PEOPLE_CAP = 100;

const LIBRARY_CONCURRENCY = 10;
const PROOF_SHOWS = 3;

const titleOf = (
  id: number,
  ...libraries: ReadonlyArray<ReadonlyArray<LibraryEntry>>
) => {
  for (const entries of libraries) {
    const title = entries.find((entry) => entry.id === id)?.title;
    if (title) {
      return title;
    }
  }
  return '';
};

const toRow = (
  user: FollowUser,
  relation: Pick<CircleRow, 'following' | 'followsYou'>,
  viewer: Readonly<{ ids: TasteIds; entries: ReadonlyArray<LibraryEntry> }>,
  entries: ReadonlyArray<LibraryEntry>,
  watching: WatchingNow | null,
): CircleRow & Readonly<{ score: number }> => {
  const taste = computeTaste(viewer.ids, toLibraryIds(entries));
  return {
    ...relation,
    id: user.id,
    match: {
      level: taste.level,
      sharedCount: taste.sharedCount,
      sharedShows: taste.sharedShows.slice(0, PROOF_SHOWS).map((show) => ({
        id: show.id,
        relation: show.relation,
        title: titleOf(show.id, entries, viewer.entries),
      })),
    },
    score: taste.score,
    username: user.username,
    watching,
  };
};

const withoutScore = ({
  score: _score,
  ...row
}: CircleRow & Readonly<{ score: number }>): CircleRow => row;

export const getCirclePeople = async (
  viewer: Pick<User, 'id' | 'followerCount' | 'followingCount'>,
): Promise<CirclePeople> => {
  const page = {
    options: { limit: CIRCLE_PEOPLE_CAP },
    skipPendingDeletion: true,
    userId: viewer.id,
  };
  const [following, followers, own] = await Promise.all([
    getFollowing(page),
    getFollowers(page),
    readLibrary(viewer.id),
  ]);

  // Both lists are read whole up to the cap, so they answer each other
  const followerIds = new Set(followers.items.map((user) => user.id));
  const followingIds = new Set(following.items.map((user) => user.id));
  const people = [
    ...following.items,
    ...followers.items.filter((user) => !followingIds.has(user.id)),
  ];

  const limit = createLimiter(LIBRARY_CONCURRENCY);
  const [libraries, watching] = await Promise.all([
    Promise.all(people.map((user) => limit(() => readLibrary(user.id)))),
    readWatchingNowMany(
      people.map((user) => user.id),
      Date.now(),
    ),
  ]);
  const self = { entries: own.entries, ids: toLibraryIds(own.entries) };
  const rows = new Map(
    people.map((user, index) => [
      user.id,
      toRow(
        user,
        {
          following: followingIds.has(user.id),
          followsYou: followerIds.has(user.id),
        },
        self,
        libraries[index]?.entries ?? [],
        watching.get(user.id) ?? null,
      ),
    ]),
  );
  const rowsOf = (users: ReadonlyArray<FollowUser>) =>
    users.flatMap((user) => rows.get(user.id) ?? []);

  return {
    capped: following.nextCursor !== null || followers.nextCursor !== null,
    followerCount: Math.max(viewer.followerCount ?? 0, followers.items.length),
    followers: rowsOf(followers.items).map(withoutScore),
    following: rowsOf(following.items)
      .sort((a, b) =>
        byClosestMatch(
          { ...a, level: a.match.level },
          { ...b, level: b.match.level },
        ),
      )
      .map(withoutScore),
    followingCount: Math.max(
      viewer.followingCount ?? 0,
      following.items.length,
    ),
  };
};
