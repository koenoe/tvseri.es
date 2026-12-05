import { CATCHING_UP_MIN } from '@tvseri.es/constants';
import {
  type AlmostDoneItem,
  type CatchingUpItem,
  episodeCode,
  type UpNextItem,
} from '@tvseri.es/schemas';

import { type CountedSeason, seasonBounds } from '../series/episodeKind';
import type { ShowProgress } from '../series/progress';

/*
 * The viewer's place in a show from its progress and seasons alone: no
 * facts, no clock. A client runs these on what it keeps (the web's marking
 * store), so this module stays light: it must not import the aired rule.
 */

/**
 * "3 of 15": a season's aired regular episodes watched, of its announced
 * ones (`seasonBounds`; 0 for a season the series doesn't list). From the
 * seasons and the progress alone, so a client counts as the API does.
 */
export const seasonCountsOf = (
  seasons: ReadonlyArray<CountedSeason>,
  progress: Pick<ShowProgress, 'seasons'>,
  season: number,
) => ({
  seasonTotal: seasonBounds(seasons, season).count,
  seasonWatched:
    progress.seasons.find((counts) => counts.seasonNumber === season)
      ?.watched ?? 0,
});

/** What Up next's tile says of where the viewer is in a show */
export type UpNextPlace = Pick<
  UpNextItem,
  | 'code'
  | 'episode'
  | 'firstEpisodeNumber'
  | 'isLatest'
  | 'season'
  | 'seasonFinale'
  | 'seasonTotal'
  | 'seasonWatched'
  | 'toWatch'
> &
  Readonly<{ seasonDone: number }>;

/**
 * Where the viewer is, as Up next's tile says it: the first open episode,
 * its season's counts, Latest episode and Season finale. From the progress
 * (`showProgress`), the seasons and which are all out (`allOutOf`) alone,
 * so the overview builds its tiles with it and a client moves a tile after
 * a mark with it. Null when nothing aired is open.
 */
export const upNextPlaceOf = ({
  allOut,
  progress,
  seasons,
}: Readonly<{
  progress: Pick<ShowProgress, 'aired' | 'nextUp' | 'open' | 'seasons'>;
  seasons: ReadonlyArray<CountedSeason>;
  allOut: Pick<ReadonlySet<number>, 'has'>;
}>): UpNextPlace | null => {
  const next = progress.nextUp;
  if (!next) {
    return null;
  }
  const season = next.seasonNumber;
  const bounds = seasonBounds(seasons, season);
  // The latest aired regular episode (TMDB's latest can be a special)
  const latest = progress.aired.at(-1);
  return {
    code: episodeCode(next),
    episode: next.episodeNumber,
    ...(bounds.first === 1 ? {} : { firstEpisodeNumber: bounds.first }),
    isLatest:
      latest?.seasonNumber === season &&
      latest.episodeNumber === next.episodeNumber,
    season,
    // Done: the season's aired episodes, watched or skipped
    seasonDone:
      progress.seasons.find((counts) => counts.seasonNumber === season)?.done ??
      0,
    seasonFinale: next.episodeNumber === bounds.last && allOut.has(season),
    ...seasonCountsOf(seasons, progress, season),
    toWatch: progress.open.filter((ref) => ref.seasonNumber === season).length,
  };
};

/** What every place below reads: the progress, the seasons and which are all out */
type PlaceInput = Readonly<{
  progress: Pick<ShowProgress, 'nextUp' | 'open'>;
  seasons: ReadonlyArray<CountedSeason>;
  allOut: Pick<ReadonlySet<number>, 'has'>;
}>;

/** Almost done's most: one or two episodes from a season's end */
export const ALMOST_DONE_MAX = 2;

/** What Almost done's row says of where the viewer is in a show */
export type AlmostDonePlace = Pick<
  AlmostDoneItem,
  | 'code'
  | 'firstEpisodeNumber'
  | 'season'
  | 'seasonTotal'
  | 'toGo'
  | 'unwatchedEpisodes'
>;

/**
 * Almost done: the next episode's season is all out and only one or two of
 * it are open. Null otherwise (nothing open, a season still airing, more
 * to go), so the overview and a client moving a row after a mark agree.
 */
export const almostDonePlaceOf = ({
  allOut,
  progress,
  seasons,
}: PlaceInput): AlmostDonePlace | null => {
  const next = progress.nextUp;
  if (!next || !allOut.has(next.seasonNumber)) {
    return null;
  }
  const season = next.seasonNumber;
  const left = progress.open.filter((ref) => ref.seasonNumber === season);
  if (left.length > ALMOST_DONE_MAX) {
    return null;
  }
  const { count, first } = seasonBounds(seasons, season);
  return {
    code: episodeCode(next),
    ...(first === 1 ? {} : { firstEpisodeNumber: first }),
    season,
    seasonTotal: count,
    toGo: left.length,
    unwatchedEpisodes: left.map((ref) => ref.episodeNumber),
  };
};

/** The waiting episodes a Catching up row is sent, from the first */
export const CATCHING_UP_RUN = 8;

/** What Catching up's row says of the episodes waiting */
export type CatchingUpRun = Pick<
  CatchingUpItem,
  'episodes' | 'nextUp' | 'waiting'
>;

/**
 * Catching up: `CATCHING_UP_MIN` or more aired episodes open, unless Almost
 * done says it first (one block a show). The first `CATCHING_UP_RUN` of
 * them, Next up and the count; null when the show isn't catching up.
 */
export const catchingUpRunOf = (input: PlaceInput): CatchingUpRun | null => {
  const { open, nextUp } = input.progress;
  if (!nextUp || open.length < CATCHING_UP_MIN || almostDonePlaceOf(input)) {
    return null;
  }
  return {
    episodes: open.slice(0, CATCHING_UP_RUN).map((ref) => episodeCode(ref)),
    nextUp: episodeCode(nextUp),
    waiting: open.length,
  };
};
