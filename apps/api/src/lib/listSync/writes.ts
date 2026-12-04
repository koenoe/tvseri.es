import type { Season, TvSeries } from '@tvseri.es/schemas';
import { caughtUpState, lastWatchOf } from '@tvseri.es/utils';

import type { ListState } from './state';

/**
 * What placing a show needs of it: its list item's fields, its aired count,
 * per season how many aired (which skips count as done) and whether more is
 * to come (`isOver`: its status and next episode)
 */
export type PlacementSeries = Pick<
  TvSeries,
  'id' | 'numberOfAiredEpisodes' | 'posterPath' | 'slug' | 'status' | 'title'
> &
  Readonly<{
    nextEpisodeToAir?: Readonly<{ airDate: string }> | null;
    seasons?: ReadonlyArray<
      Pick<
        Season,
        'firstEpisodeNumber' | 'numberOfAiredEpisodes' | 'seasonNumber'
      >
    >;
  }>;

type Watch = Readonly<{
  seasonNumber: number;
  episodeNumber: number;
  watchedAt: number;
  dateUnknown?: boolean;
}>;

/**
 * A show's place in its list (`createdAt`): its last watch (`lastWatchOf`:
 * the newest dated regular watch), so a special or an "I don't remember"
 * mark never moves it. With only undated marks, when the newest of them was
 * made. Null with nothing regular watched.
 */
export const listPlaceOf = (watched: ReadonlyArray<Watch>): number | null => {
  const last = lastWatchOf(watched);
  if (!last) return null;
  return (
    last.watchedAt ??
    Math.max(
      ...watched
        .filter((watch) => watch.seasonNumber > 0)
        .map((watch) => watch.watchedAt),
    )
  );
};

export type Plan = Readonly<{
  tvSeries: PlacementSeries;
  state: ListState;
  /** The series is over (`isOver`): a caught-up show is Finished, not Up to date */
  over: boolean;
  /** The show's place in its list (`listPlaceOf`), null when none */
  lastWatchedAt: number | null;
  regularCount: number;
}>;

/** The lists placement moves a show between: a show is in one at most */
export const PLACED_LISTS = ['IN_PROGRESS', 'UP_TO_DATE', 'WATCHED'] as const;

export type PlacedList = (typeof PLACED_LISTS)[number];

/**
 * The list a plan puts the show in: In progress, or caught up
 * (`caughtUpState`: Finished once the series is over, Up to date while it
 * runs); null for none
 */
export const placedListOf = ({
  over,
  state,
}: Pick<Plan, 'over' | 'state'>): PlacedList | null => {
  if (state === 'none') {
    return null;
  }
  if (state === 'in_progress') {
    return 'IN_PROGRESS';
  }
  return caughtUpState({ over }) === 'finished' ? 'WATCHED' : 'UP_TO_DATE';
};

/** The list writes a plan comes to, before anyone executes them */
export type ListWrites = Readonly<{
  /** The item to put (absent: the show leaves every list) */
  put?: Readonly<{
    listId: PlacedList;
    /** Its place in the list */
    createdAt?: number;
    id: number;
    posterPath: string;
    slug: string;
    status: TvSeries['status'];
    title: string;
  }>;
  /** Lists the show leaves; the nightly and mark writes check them as read */
  remove: ReadonlyArray<PlacedList>;
  /** Lists the show leaves without a check */
  alsoRemove: ReadonlyArray<'RESUMING_SOON'>;
  /** Its watchlist entry: parked while it's being watched, back when not */
  watchlist: 'park' | 'restore';
}>;

/**
 * The one rule from a plan to list writes, so running them again gives the
 * same items (the stream executes them as independent writes, the mark
 * request and the nightly job as one conditional transaction):
 *
 * - caught up on a running series: into Up to date (UP_TO_DATE), out of the
 *   other two; Resuming soon stays (a subset of Up to date)
 * - caught up on a series that is over: into Finished (WATCHED), out of the
 *   other two and Resuming soon
 * - in progress: into In progress, out of the other two and Resuming soon
 * - none (nothing regular watched, or nothing aired): out of all of them
 *
 * The item's `createdAt` (its place in the list) is the show's last watch
 * (`listPlaceOf`), unless `placedAt` says otherwise (the
 * nightly job surfaces a show with a new episode now). A watched show's
 * watchlist entry is parked; with nothing watched it comes back with its
 * original `createdAt`.
 */
export const listWrites = (plan: Plan, placedAt?: number): ListWrites => {
  const { lastWatchedAt, tvSeries } = plan;
  const listId = placedListOf(plan);
  const remove = PLACED_LISTS.filter((list) => list !== listId);
  if (listId === null) {
    return { alsoRemove: ['RESUMING_SOON'], remove, watchlist: 'restore' };
  }
  return {
    alsoRemove: listId === 'UP_TO_DATE' ? [] : ['RESUMING_SOON'],
    put: {
      // Never null here: something regular is watched
      createdAt: placedAt ?? lastWatchedAt ?? undefined,
      id: tvSeries.id,
      listId,
      posterPath: tvSeries.posterPath,
      slug: tvSeries.slug,
      status: tvSeries.status,
      title: tvSeries.title,
    },
    remove,
    watchlist: 'park',
  };
};
