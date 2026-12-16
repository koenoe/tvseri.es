import type { UpNextItem, WatchingNow } from '@tvseri.es/schemas';
import { resolveSeasonMinutes } from '../runtime/minutesFor';
import { isOver } from '../series/status';
import { upNextPlaceOf } from './place';
import {
  byRecent,
  identity,
  isCutShort,
  isSetAside,
  minutesOf,
  minutesOfOne,
  seasonUnwatched,
} from './shared';
import { codeOf, type EpisodeRef, type ShowState } from './showState';

/** A binge day as Up next carries it ("7 of 10 out · all out Dec 18") */
const bingeOf = (binge: NonNullable<ShowState['binge']>) => ({
  count: binge.count,
  date: binge.date,
});

type UpNextState = ShowState & Readonly<{ nextUp: EpisodeRef }>;

/** The shows Up next lists, in its order (the runtimes play no part) */
export const upNextStates = (states: ReadonlyArray<ShowState>): UpNextState[] =>
  states
    .filter(
      (state): state is UpNextState =>
        state.nextUp !== null && !isSetAside(state),
    )
    .sort(byRecent);

/**
 * What someone is watching now: Up next's first series, so the follow lists,
 * Circle and a visitor's Watching now can never say otherwise than Up next
 * (a series is on Watching exactly when it has an Up next). Null when Up next
 * is empty.
 */
export const watchingNowOf = (
  states: ReadonlyArray<ShowState>,
): WatchingNow | null => {
  const head = upNextStates(states)[0];
  return head
    ? {
        seriesId: head.facts.id,
        slug: head.facts.slug,
        title: head.facts.title,
      }
    : null;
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
        ...(state.lastWatchedSource && {
          lastWatchedSource: state.lastWatchedSource,
        }),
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
