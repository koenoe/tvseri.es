import 'server-only';

import type {
  AppProfileOverview,
  Overview,
  TvSeries,
} from '@tvseri.es/schemas';

import { isAccountGone } from '@/auth/me';
import type { ViewerContext } from '@/auth/viewerContext';
import { ApiError, apiFetch } from '@/lib/api/client';
import { isUnavailable } from '@/lib/cache/unavailable';
import { readProfileCounts } from '@/lib/profile/counts';
import { isDayZero } from '@/lib/profile/dayZero';
import { type ProfileUser, resolveProfileUser } from '@/lib/profile/user';
import { loadTrendingShows } from '@/lib/series/trending';

import { AppNotFound } from '../appRoute';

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
  following: boolean | null;
  followsYou: boolean;
}>;

export async function readFollowValues(
  accessToken: string,
  viewerId: string,
  ownerId: string,
  isOwner: boolean,
): Promise<FollowValues> {
  if (isOwner) {
    return { following: null, followsYou: false };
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
  return {
    following: following?.value ?? null,
    followsYou: followsYou?.value ?? false,
  };
}

export async function readTrendingOrNull(): Promise<ReadonlyArray<TvSeries> | null> {
  try {
    const shows = await loadTrendingShows();
    return isUnavailable(shows) ? null : shows;
  } catch {
    return null;
  }
}

export async function buildProfileIdentity(
  user: ProfileUser,
  options: Readonly<{
    isOwner: boolean;
    overview?: Overview | null;
    follow?: FollowValues;
  }>,
): Promise<AppProfileOverview['identity']> {
  const counts = await readProfileCounts(user.id);
  const { watchesOn, watchesOnExtra } = formatWatchesOn(user.watchProviders);
  const resolvedCounts = isUnavailable(counts)
    ? { episodes: 0, finished: 0, followers: 0, following: 0 }
    : counts;
  const dayZero =
    options.isOwner && options.overview ? isDayZero(options.overview) : false;

  return {
    createdAt: user.createdAt,
    episodesCount: resolvedCounts.episodes,
    finishedCount: resolvedCounts.finished,
    followersCount: resolvedCounts.followers,
    following: options.follow?.following ?? (options.isOwner ? null : false),
    followingCount: resolvedCounts.following,
    followsYou: options.follow?.followsYou ?? false,
    id: user.id,
    isDayZero: dayZero,
    isOwner: options.isOwner,
    username: user.username,
    watchesOn,
    watchesOnExtra,
  };
}
