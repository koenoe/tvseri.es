import type { TasteLevel } from '@tvseri.es/schemas';
import { toLibraryIds } from '@tvseri.es/utils';
import { findUser } from '@/lib/db/user';
import { readLibrary } from '@/lib/library';
import { computeTaste } from '@/lib/tasteMatch';

import { listOf, type Words } from './words';

export type NewFollower = Readonly<{
  level: TasteLevel | null;
  /** Up to two series they both watch, the strongest first */
  shared: ReadonlyArray<string>;
  username: string;
}>;

const MAX_SHARED = 2;
const MAX_NAMED = 2;

/** Null when their account is gone */
export const readFollower = async (
  userId: string,
  followerId: string,
): Promise<NewFollower | null> => {
  const follower = await findUser({ userId: followerId });
  if (!follower || follower.deletionRequestedAt) {
    return null;
  }
  const [own, theirs] = await Promise.all([
    readLibrary(userId),
    readLibrary(followerId),
  ]);
  const titles = new Map(
    [...theirs.entries, ...own.entries].map(({ id, title }) => [id, title]),
  );
  const { level, sharedShows } = computeTaste(
    toLibraryIds(own.entries),
    toLibraryIds(theirs.entries),
  );
  return {
    level,
    shared: sharedShows
      .filter(({ relation }) => relation !== 'both-stopped')
      .flatMap(({ id }) => titles.get(id) || [])
      .slice(0, MAX_SHARED),
    username: follower.username,
  };
};

export const followerWords = (
  followers: readonly [NewFollower, ...NewFollower[]],
): Words => {
  const names = followers.map(({ username }) => username);
  if (followers.length > 1) {
    const more = names.length - MAX_NAMED;
    return {
      body: '',
      title: `${listOf(more > 0 ? [...names.slice(0, MAX_NAMED), `${more} more`] : names)} follow you`,
    };
  }
  const [{ shared, username }] = followers;
  return {
    body: shared.length > 0 ? `You both watch ${listOf(shared)}.` : '',
    title: `${username} follows you`,
  };
};
