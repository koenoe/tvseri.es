import { episodeCode, type UpNextItem } from '@tvseri.es/schemas';
import { resolveSeasonMinutes } from '../runtime/minutesFor';
import { type CountedSeason, seasonBounds } from '../series/episodeKind';
import type { ShowProgress } from '../series/progress';
import { isOver } from '../series/status';
import {
  byRecent,
  identity,
  isCutShort,
  isSetAside,
  minutesOf,
  minutesOfOne,
  seasonCountsOf,
  seasonUnwatched,
} from './shared';
import { codeOf, type EpisodeRef, type ShowState } from './showState';

/** A binge day as Up next carries it ("7 of 10 out · all out Dec 18") */
const bingeOf = (binge: NonNullable<ShowState['binge']>) => ({
  count: binge.count,
  date: binge.date,
});

/** A show with an episode to watch next */
type UpNextState = ShowState & Readonly<{ nextUp: EpisodeRef }>;

/** The shows Up next lists, in its order (the runtimes play no part) */
export const upNextStates = (states: ReadonlyArray<ShowState>): UpNextState[] =>
  states
    .filter(
      (state): state is UpNextState =>
        state.nextUp !== null && !isSetAside(state),
    )
    .sort(byRecent);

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

export const buildUpNext = (states: ReadonlyArray<ShowState>): UpNextItem[] =>
  upNextStates(states).flatMap((state) => {
    const place = upNextPlaceOf({
      allOut: state.allOut,
      progress: state.progress,
      seasons: state.facts.seasons,
    });
    if (!place) {
      return [];
    }
    const next = state.nextUp;
    const upcoming = state.facts.nextEpisodeToAir;
    return [
      {
        ...identity(state),
        ...place,
        // every season all out, so a client moving the tile either way
        // can say "Season finale" without the facts
        allOutSeasons: [...state.allOut.keys()].sort((a, b) => a - b),
        // Up next's season airs weekly: its binge day (`bingeSeasonOf`)
        ...(state.binge && { binge: bingeOf(state.binge) }),
        // back from a wait: the day all of it came out ("All 10 out today");
        // not a season a cancellation cut short
        ...(state.waited?.season === next.season &&
          !isCutShort(state, next.season) && {
            allOutOn: state.waited.day,
          }),
        lastWatchedAt: state.lastWatchedAt,
        lastWatchedCode: state.lastWatched ? codeOf(state.lastWatched) : null,
        nextSeasonTba: place.seasonFinale && !upcoming && !isOver(state.facts),
        nextToAir: upcoming?.airDate
          ? {
              airDate: upcoming.airDate,
              episode: upcoming.episodeNumber,
              season: upcoming.seasonNumber,
            }
          : null,
        runtime: minutesOfOne(state, next),
        seasonRuntimes: resolveSeasonMinutes(
          state.runtimes,
          next.season,
          place.seasonTotal,
          state.facts.episodeRuntime,
          place.firstEpisodeNumber,
        ),
        timeLeftMinutes: minutesOf(state, seasonUnwatched(state, next.season)),
      },
    ];
  });
