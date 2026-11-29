import {
  isImportOpen,
  type LastImport,
  type WatchedItem,
  type WatchingNow,
  type WatchSource,
  watchSourceOf,
} from '@tvseri.es/schemas';

/**
 * What the sub-pages' client lists read, trimmed on the server for both the
 * first page (RSC props) and later pages (route handlers).
 */

/**
 * One episode in the History diary: a watched item minus what its rows
 * don't draw (where it was watched, when it aired), plus where it came from
 * (`source`, absent when nothing names it) and, for the owner only, whether
 * it is from their last import while that can still be undone
 * (`lastImport`: its tag links there). Never the import's id.
 */
export type DiaryItem = Readonly<
  Pick<
    WatchedItem,
    | 'episodeNumber'
    | 'episodeTitle'
    | 'posterImage'
    | 'runtime'
    | 'seasonNumber'
    | 'seriesId'
    | 'slug'
    | 'title'
    | 'watchedAt'
  > & {
    source?: WatchSource;
    lastImport?: true;
  }
>;

/** The last import's id while it can still be undone, else null */
export const openImportOf = (
  lastImport: LastImport | undefined,
): string | null =>
  lastImport && isImportOpen(lastImport, lastImport.importId)
    ? lastImport.importId
    : null;

/**
 * `openImport`: the owner's last import while it can be undone, else null.
 * The source is read through `watchSourceOf`, so an API from before
 * History sources (no `source` on the item) still names syncs, imports and
 * Plex from the import id and provider.
 */
export const toDiaryItem = (
  item: WatchedItem,
  openImport: string | null = null,
): DiaryItem => {
  const source = watchSourceOf(item);
  return {
    episodeNumber: item.episodeNumber,
    episodeTitle: item.episodeTitle,
    posterImage: item.posterImage,
    runtime: item.runtime,
    seasonNumber: item.seasonNumber,
    seriesId: item.seriesId,
    slug: item.slug,
    title: item.title,
    watchedAt: item.watchedAt,
    ...(source ? { source } : {}),
    ...(source === 'csv' && openImport && item.importId === openImport
      ? { lastImport: true as const }
      : {}),
  };
};

/**
 * A row on the Social page and the visitor's Circle (`GET /user/:id/followers`,
 * `/following`); `watching` only comes with `?include=watching` (else null).
 */
export type FollowItem = Readonly<{
  id: string;
  username: string;
  followerCount: number;
  followingCount: number;
  isFollower: boolean;
  isFollowing: boolean;
  isMe: boolean;
  /** What they're watching now; null: nothing, or not asked for */
  watching: WatchingNow | null;
}>;

/** The API's row: `watching` is there only when it was asked for */
export type ApiFollowItem = Omit<FollowItem, 'watching'> &
  Readonly<{ watching?: WatchingNow | null }>;

export const toFollowItem = (item: ApiFollowItem): FollowItem => ({
  followerCount: item.followerCount,
  followingCount: item.followingCount,
  id: item.id,
  isFollower: item.isFollower,
  isFollowing: item.isFollowing,
  isMe: item.isMe,
  username: item.username,
  watching: item.watching
    ? {
        seriesId: item.watching.seriesId,
        slug: item.watching.slug,
        title: item.watching.title,
      }
    : null,
});
