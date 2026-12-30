import type { UpNextItem, WatchingNow } from '@tvseri.es/schemas';
import { resolveSeasonMinutes } from '../runtime/minutesFor';
import { isSnoozed } from '../series/snoozed';
import { isOver } from '../series/status';
import { DAY_MS, startOfDayUtc } from '../time/utc';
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

/**
 * Until when `watchingNowOf` gives the same answer without a write: it reads
 * the clock only through air dates, which count by UTC day (`hasAiredAt`),
 * and snoozes, which end at their instant (`isSnoozed`). So the next UTC
 * midnight, or a snooze of the member's series ending before it. `prefs` are
 * those of the series `watchingNowOf` was given.
 */
export const watchingNowHoldsUntil = (
  prefs: Iterable<
    Readonly<{ paused?: string | null; snoozedUntil?: number | null }>
  >,
  now: number,
): number => {
  let until = startOfDayUtc(now) + DAY_MS;
  for (const pref of prefs) {
    const ends = pref.snoozedUntil;
    if (isSnoozed(pref, now) && typeof ends === 'number' && ends < until) {
      until = ends;
    }
  }
  return until;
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
          place.episodeNumbers,
        ),
        timeLeftMinutes: minutesOf(state, seasonUnwatched(state, next.season)),
      },
    ];
  });
