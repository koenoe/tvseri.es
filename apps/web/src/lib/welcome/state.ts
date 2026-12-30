import {
  type AppWelcomeState,
  type EpisodeRef,
  episodeCode,
} from '@tvseri.es/schemas';

import { episodeNumberAt, episodePosition } from '@tvseri.es/utils';
import type { ControlState } from '@/lib/marking/controlState';

import { fill, WELCOME_COPY } from './copy';

/**
 * Where a series In progress is, from its next episode: the episode before
 * it ("S02E05"), else the season before it, whole ("S1"); null at the
 * start
 */
function placeBefore(
  next: EpisodeRef,
  episodeNumbers?: ReadonlyArray<number>,
): Readonly<
  { code: string; kind: 'episode' } | { kind: 'season'; n: number }
> | null {
  const position = episodePosition({ episodeNumbers }, next.episodeNumber);
  if (position > 1) {
    return {
      code: episodeCode({
        episodeNumber: episodeNumberAt({ episodeNumbers }, position - 1),
        seasonNumber: next.seasonNumber,
      }),
      kind: 'episode',
    };
  }
  return next.seasonNumber > 1
    ? { kind: 'season', n: next.seasonNumber - 1 }
    : null;
}

type Place = ReturnType<typeof placeBefore>;

/** A stop, worded by its place: "Stopped after S4", "Stopped after S01E05" */
export function stoppedState(place: Place): AppWelcomeState {
  return {
    kind: 'stopped',
    label: place
      ? fill(WELCOME_COPY.watched.stoppedAfter, {
          label: place.kind === 'episode' ? place.code : `S${place.n}`,
        })
      : WELCOME_COPY.states.stopped,
  };
}

/**
 * A stop's place from the episode it is at: the season, whole, when that
 * is its last aired episode (`seasonEnd`), else the episode
 */
export const stopPlaceOf = (at: EpisodeRef, seasonEnd: boolean): Place =>
  seasonEnd
    ? { kind: 'season', n: at.seasonNumber }
    : { code: episodeCode(at), kind: 'episode' };

/**
 * A welcome tile's state, worded from the viewer's state of the series
 * (`/me/series-states`, or the marking store's live state after a press):
 * where they are up to, a stop and its place, or a season. `stopped`: the
 * viewer stopped it (a stop on a caught-up series keeps that shelf's words;
 * both count on Watched). null: not picked.
 */
export function welcomeStateOf(
  state: ControlState,
  stopped = false,
): AppWelcomeState {
  // from its next episode: a season TMDB skips (S1, then S3) reads as the
  // one before the next; the tab words its own stops from the marks
  if (stopped && state.kind === 'watching') {
    return stoppedState(
      state.next && placeBefore(state.next, state.episodeNumbers),
    );
  }
  switch (state.kind) {
    case 'new':
      return null;
    case 'watchlist':
      return {
        kind: 'watchlist',
        label: WELCOME_COPY.watching.answers.watchlist,
      };
    case 'up-to-date':
      return { kind: 'up-to-date', label: WELCOME_COPY.states.upToDate };
    case 'finished':
      return { kind: 'finished', label: WELCOME_COPY.watching.answers.seenAll };
    case 'watching': {
      const { next } = state;
      if (!next) {
        return { kind: 'watching', label: WELCOME_COPY.states.watching };
      }
      // "Just started" marks the first episode alone
      if (
        next.seasonNumber === 1 &&
        episodePosition(state, next.episodeNumber) === 2
      ) {
        return {
          kind: 'watching',
          label: WELCOME_COPY.watching.answers.started,
        };
      }
      const place = placeBefore(next, state.episodeNumbers);
      const label = !place
        ? WELCOME_COPY.states.watching
        : place.kind === 'episode'
          ? fill(WELCOME_COPY.states.upTo, { code: place.code })
          : fill(WELCOME_COPY.states.upToSeason, { n: place.n });
      return { kind: 'watching', label };
    }
  }
}
