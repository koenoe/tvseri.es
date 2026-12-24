import 'server-only';

import type { AppProfileOverview, Overview } from '@tvseri.es/schemas';

import type { ViewerContext } from '@/auth/viewerContext';
import { isUnavailable, type Unavailable } from '@/lib/cache/unavailable';
import { type ProfileCounts, readProfileCounts } from '@/lib/profile/counts';
import { isDayZero } from '@/lib/profile/dayZero';
import type { FollowState } from '@/lib/profile/follow';
import { type ProfileUser, resolveProfileUser } from '@/lib/profile/user';

import { AppNotFound } from '../appRoute';

type AppProfileIdentity = AppProfileOverview['identity'];

export type ResolvedAppProfile = Readonly<{
  isOwner: boolean;
  user: ProfileUser;
}>;

/**
 * Resolves `:username` for a signed-in viewer: compares against `/me` first
 * for the owner so fresh edits bypass CDN lag, falling back to `loadProfileUser`.
 * Throws `AppNotFound` when no matching account exists.
 */
export async function requireAppProfile(
  viewer: ViewerContext,
  username: string,
): Promise<ResolvedAppProfile> {
  const found = await resolveProfileUser(username, viewer.id, viewer.user);
  if (!found) {
    throw new AppNotFound();
  }
  return found;
}

const MAX_WATCHES_ON_ICONS = 8;

export function formatWatchesOn(
  providers: ReadonlyArray<Readonly<{ logo: string; name: string }>>,
): Readonly<{
  watchesOn: AppProfileOverview['identity']['watchesOn'];
  watchesOnExtra: number;
}> {
  if (providers.length <= MAX_WATCHES_ON_ICONS) {
    return {
      watchesOn: providers.map(({ logo, name }) => ({ logo, name })),
      watchesOnExtra: 0,
    };
  }
  return {
    watchesOn: providers
      .slice(0, MAX_WATCHES_ON_ICONS - 1)
      .map(({ logo, name }) => ({ logo, name })),
    watchesOnExtra: providers.length - (MAX_WATCHES_ON_ICONS - 1),
  };
}

const NO_COUNTS: ProfileCounts = {
  episodes: 0,
  finished: 0,
  followers: 0,
  following: 0,
};

/**
 * A profile's identity block (the overview's and Stats'). Counts that didn't
 * load are 0 with `countsFailed`, so the app says they're unavailable
 * instead of "No episodes yet"; a follow state that didn't is null, so
 * Follow is off rather than a guess that could unfollow someone.
 */
export function identityOf(
  user: Pick<ProfileUser, 'createdAt' | 'id' | 'username'> &
    Readonly<{ watchProviders: Parameters<typeof formatWatchesOn>[0] }>,
  counts: ProfileCounts | Unavailable,
  options: Readonly<{
    /** null: your own profile, or a follow state that didn't load */
    follow: FollowState | null;
    isDayZero: boolean;
    isOwner: boolean;
  }>,
): AppProfileIdentity {
  const known = isUnavailable(counts) ? null : counts;
  const shown = known ?? NO_COUNTS;
  const { watchesOn, watchesOnExtra } = formatWatchesOn(user.watchProviders);
  return {
    countsFailed: known === null,
    createdAt: user.createdAt,
    episodesCount: shown.episodes,
    finishedCount: shown.finished,
    followersCount: shown.followers,
    following: options.follow?.following ?? null,
    followingCount: shown.following,
    followsYou: options.follow?.followsYou ?? false,
    isDayZero: options.isDayZero,
    isOwner: options.isOwner,
    username: user.username,
    watchesOn,
    watchesOnExtra,
  };
}

export async function buildProfileIdentity(
  user: ProfileUser,
  options: Readonly<{
    follow: FollowState | null;
    isOwner: boolean;
    overview: Overview | null;
  }>,
): Promise<AppProfileIdentity> {
  const counts = await readProfileCounts(user.id);
  return identityOf(user, counts, {
    follow: options.follow,
    isDayZero:
      options.isOwner && options.overview ? isDayZero(options.overview) : false,
    isOwner: options.isOwner,
  });
}
