import type { UpNextItem } from '@tvseri.es/schemas';
import { resolveSeasonMinutes } from '../runtime/minutesFor';
import { seasonBounds } from '../series/episodeKind';
import { isOver } from '../series/status';
import {
  byRecent,
  identity,
  isCutShort,
  isSetAside,
  minutesOf,
  minutesOfOne,
  seasonProgress,
  seasonToWatch,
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

export const buildUpNext = (states: ReadonlyArray<ShowState>): UpNextItem[] =>
  upNextStates(states).map((state) => {
    const next = state.nextUp;
    const toWatch = seasonToWatch(state, next.season);
    const progress = seasonProgress(state, next.season);
    const total = progress.seasonTotal;
    const bounds = seasonBounds(state.facts.seasons, next.season);
    const upcoming = state.facts.nextEpisodeToAir;
    const seasonFinale =
      next.episode === bounds.last && state.allOut.has(next.season);
    // The latest aired regular episode (TMDB's latest can be a special)
    const latest = state.progress.aired.at(-1);

    return {
      ...identity(state),
      code: codeOf(next),
      episode: next.episode,
      ...(bounds.first === 1 ? {} : { firstEpisodeNumber: bounds.first }),
      allOutSeasons: [...state.allOut.keys()]
        .filter((season) => season >= next.season)
        .sort((a, b) => a - b),
      // Up next's season airs weekly: its binge day (`bingeSeasonOf`)
      ...(state.binge && { binge: bingeOf(state.binge) }),
      // back from a wait: the day all of it came out ("All 10 out today");
      // not a season a cancellation cut short
      ...(state.waited?.season === next.season &&
        !isCutShort(state, next.season) && {
          allOutOn: state.waited.day,
        }),
      isLatest:
        latest?.seasonNumber === next.season &&
        latest.episodeNumber === next.episode,
      lastWatchedAt: state.lastWatchedAt,
      lastWatchedCode: state.lastWatched ? codeOf(state.lastWatched) : null,
      nextSeasonTba: seasonFinale && !upcoming && !isOver(state.facts),
      nextToAir: upcoming?.airDate
        ? {
            airDate: upcoming.airDate,
            episode: upcoming.episodeNumber,
            season: upcoming.seasonNumber,
          }
        : null,
      runtime: minutesOfOne(state, next),
      season: next.season,
      seasonFinale,
      seasonRuntimes: resolveSeasonMinutes(
        state.runtimes,
        next.season,
        total,
        state.facts.episodeRuntime,
        bounds.first,
      ),
      ...progress,
      // Done: the season's aired episodes, watched or skipped
      seasonDone:
        state.progress.seasons.find(
          (counts) => counts.seasonNumber === next.season,
        )?.done ?? 0,
      timeLeftMinutes: minutesOf(state, seasonUnwatched(state, next.season)),
      toWatch,
    };
  });
