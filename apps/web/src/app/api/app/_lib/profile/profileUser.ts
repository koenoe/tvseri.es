import 'server-only';

import type {
  AppProfileOverview,
  Overview,
  TvSeries,
} from '@tvseri.es/schemas';

import { isAccountGone } from '@/auth/me';
import type { ViewerContext } from '@/auth/viewerContext';
import { ApiError, apiFetch } from '@/lib/api/client';
import { isUnavailable, type Unavailable } from '@/lib/cache/unavailable';
import { type ProfileCounts, readProfileCounts } from '@/lib/profile/counts';
import { isDayZero } from '@/lib/profile/dayZero';
import { type ProfileUser, resolveProfileUser } from '@/lib/profile/user';
import { loadTopRatedShows } from '@/lib/series/topRated';
import { loadTrendingShows } from '@/lib/series/trending';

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

/** Catch non-auth API failures cleanly so secondary blocks degrade gracefully. */
export function optionalProfileRead<T>(read: Promise<T>): Promise<T | null> {
  return read.catch((error: unknown) => {
    if (
      isAccountGone(error) ||
      (error instanceof ApiError && error.status === 401)
    ) {
      throw error;
    }
    return null;
  });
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

export type FollowValues = Readonly<{
  /** null: your own profile, or the follow state didn't load */
  following: boolean | null;
  followsYou: boolean;
}>;

/** Your own profile, or a follow state that didn't load: no guess either way */
const NO_FOLLOW: FollowValues = { following: null, followsYou: false };

/**
 * Both directions of the follow between viewer and owner, one state as the
 * web reads it (`loadFollowState`): either read failing leaves it unknown,
 * so Follow is off rather than a guess that could unfollow someone.
 */
export async function readFollowValues(
  accessToken: string,
  viewerId: string,
  ownerId: string,
  isOwner: boolean,
): Promise<FollowValues> {
  if (isOwner) {
    return NO_FOLLOW;
  }
  const [following, followsYou] = await Promise.all([
    optionalProfileRead(
      apiFetch<Readonly<{ value: boolean }>>('/user/:id/following/:fid', {
        accessToken,
        params: { fid: ownerId, id: viewerId },
      }),
    ),
    optionalProfileRead(
      apiFetch<Readonly<{ value: boolean }>>('/user/:id/following/:fid', {
        accessToken,
        params: { fid: viewerId, id: ownerId },
      }),
    ),
  ]);
  return following && followsYou
    ? { following: following.value, followsYou: followsYou.value }
    : NO_FOLLOW;
}

export async function readTrendingOrNull(): Promise<ReadonlyArray<TvSeries> | null> {
  try {
    const shows = await loadTrendingShows();
    return isUnavailable(shows) ? null : shows;
  } catch {
    return null;
  }
}

export async function readTopRatedOrNull(): Promise<ReadonlyArray<TvSeries> | null> {
  try {
    const shows = await loadTopRatedShows();
    return isUnavailable(shows) ? null : shows;
  } catch {
    return null;
  }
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
 * instead of "No episodes yet".
 */
export function identityOf(
  user: Pick<ProfileUser, 'createdAt' | 'id' | 'username'> &
    Readonly<{ watchProviders: Parameters<typeof formatWatchesOn>[0] }>,
  counts: ProfileCounts | Unavailable,
  options: Readonly<{
    follow: FollowValues;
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
    following: options.follow.following,
    followingCount: shown.following,
    followsYou: options.follow.followsYou,
    id: user.id,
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
    follow: FollowValues;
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
