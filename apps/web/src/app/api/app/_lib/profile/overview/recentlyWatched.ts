import 'server-only';

import type {
  AppProfileOverview,
  LibraryIds,
  WatchedItem,
} from '@tvseri.es/schemas';
import { isNewToViewer } from '@/lib/marking/librarySets';
import { stackWatched } from '@/lib/profile/stackWatched';

/** The latest watches, stacked by series */
export const recentlyWatchedLane = (
  items: ReadonlyArray<WatchedItem>,
  isOwner: boolean,
  viewerLibrary: LibraryIds | null,
): NonNullable<AppProfileOverview['recentlyWatched']> =>
  stackWatched(items, 5, !isOwner).map((stack) => ({
    backdropColor: '',
    codeRange: stack.range,
    episodes: stack.episodes.map((ep) => ({
      code: ep.code,
      episode: ep.episode,
      runtime: 0,
      season: ep.season,
      watchedAt: ep.dateUnknown ? null : ep.watchedAt,
    })),
    isNewToYou:
      !isOwner &&
      viewerLibrary !== null &&
      isNewToViewer(viewerLibrary, stack.seriesId),
    latestWatchedAt:
      stack.episodes[0] && !stack.episodes[0].dateUnknown
        ? stack.episodes[0].watchedAt
        : null,
    poster: stack.poster ?? '',
    seriesId: stack.seriesId,
    slug: stack.slug,
    title: stack.title,
  }));
