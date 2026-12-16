import type {
  AppWelcomeState,
  EpisodeRef,
  LibraryIds,
} from '@tvseri.es/schemas';

import { isStopped } from '@tvseri.es/utils';

import type { MarkingCommands } from '@/lib/marking/commands';
import {
  type ControlState,
  liveControlState,
  NEW_TO_YOU,
} from '@/lib/marking/controlState';
import {
  airedInSeason,
  airedRegularEpisodes,
  parseCode,
  regularWatchedCount,
} from '@/lib/marking/progress';
import { stoppedPlace } from '@/lib/marking/stop';
import type { SeriesBase } from '@/lib/marking/types';

import { stopPlaceOf, stoppedState, welcomeStateOf } from './state';

/** Where an answer that isn't a stop leaves the series, before its marks are read */
function controlStateOf(
  answer: Exclude<WelcomeAnswer, Readonly<{ kind: 'season' | 'stopAt' }>>,
): ControlState {
  const watching = (next: EpisodeRef): ControlState => ({
    kind: 'watching',
    next,
    onWatchlist: false,
    seasonTotal: null,
    seasonWatched: null,
  });
  switch (answer.kind) {
    case 'started':
      return watching({ episodeNumber: 2, seasonNumber: 1 });
    case 'upTo':
      return watching({
        episodeNumber: answer.ref.episodeNumber + 1,
        seasonNumber: answer.ref.seasonNumber,
      });
    case 'seenAll':
      return { kind: 'finished', onWatchlist: false };
    case 'watchlist':
      return { kind: 'watchlist', onWatchlist: true };
    case 'remove':
      return NEW_TO_YOU;
  }
}

/**
 * The optimistic tile state an answer stands for while the series seeds and
 * saves, so every tap flips the poster and step CTA count on frame 1. Worded
 * by `welcomeStateOf`, as the settled marks are; only what this tab can't
 * know yet (a last season, a last aired episode) may still change.
 */
export function provisionalState(answer: WelcomeAnswer): AppWelcomeState {
  switch (answer.kind) {
    case 'season':
      return stoppedState({ kind: 'season', n: answer.seasonNumber });
    case 'stopAt':
      return stoppedState(stopPlaceOf(answer.ref, false));
    default:
      return welcomeStateOf(controlStateOf(answer));
  }
}

/**
 * What a welcome card answers for one series: the watching step's ("I'm up
 * to…" with the episode tapped, Just started, Remove, or Watchlist for a
 * series not out yet) and the watched step's, which is history (All of it
 * as `seenAll`, a tile's tap too; the season stops, Stopped after S{n},
 * All of it as the last aired season; Stopped part way… on a one-season
 * series, `stopAt` the episode picked).
 */
export type WelcomeAnswer = Readonly<
  | { kind: 'remove' }
  | { kind: 'season'; seasonNumber: number }
  | { kind: 'seenAll' }
  | { kind: 'started' }
  | { kind: 'stopAt'; ref: EpisodeRef }
  | { kind: 'upTo'; ref: EpisodeRef }
  | { kind: 'watchlist' }
>;

/** The marking command an answer runs; every mark is undated ("I don't remember") */
type WelcomeWrite = Readonly<
  | { kind: 'markSeen' }
  | { kind: 'markUpTo'; ref: EpisodeRef }
  | { kind: 'stopAt'; ref: EpisodeRef }
  | { kind: 'unmarkScope' }
  | { kind: 'watchlist' }
>;

const isWatchlisted = (view: SeriesBase) => view.status?.isWatchlisted === true;

/**
 * An answer as the existing marking path writes it, by the series' marks
 * now (`view`, seeded before the press): null when it changes nothing.
 * Just started marks the first aired episode alone; a season stop stops
 * after that season's last aired episode (`stopAt`: on Stopped), all of it
 * for the last aired season; Stopped part way… after the episode (all of it
 * at the last aired one); Remove
 * unmarks the
 * regular episodes, or takes a series with none watched off the watchlist.
 */
export function writeFor(
  answer: WelcomeAnswer,
  view: SeriesBase,
): WelcomeWrite | null {
  switch (answer.kind) {
    case 'started': {
      const first = airedRegularEpisodes(view)[0];
      return first ? { kind: 'markUpTo', ref: first } : null;
    }
    case 'upTo':
      return { kind: 'markUpTo', ref: answer.ref };
    case 'stopAt': {
      // history up to the last aired episode is all of it
      const last = airedRegularEpisodes(view).at(-1);
      return last &&
        last.seasonNumber === answer.ref.seasonNumber &&
        last.episodeNumber === answer.ref.episodeNumber
        ? { kind: 'markSeen' }
        : { kind: 'stopAt', ref: answer.ref };
    }
    case 'seenAll':
      return { kind: 'markSeen' };
    case 'season': {
      const last = airedInSeason(view, answer.seasonNumber).at(-1);
      const seasons = seasonsToOffer(view);
      if (!last || answer.seasonNumber >= (seasons.at(-1) ?? 0)) {
        return { kind: 'markSeen' };
      }
      return { kind: 'stopAt', ref: last };
    }
    case 'remove':
      if (regularWatchedCount(view) > 0) {
        return { kind: 'unmarkScope' };
      }
      return isWatchlisted(view) ? { kind: 'watchlist' } : null;
    case 'watchlist':
      return isWatchlisted(view) ? null : { kind: 'watchlist' };
  }
}

/** The watched step's season stops: every regular season with an aired episode */
export const seasonsToOffer = (view: Pick<SeriesBase, 'seasons'>) =>
  view.seasons
    .filter((season) => season.seasonNumber > 0 && season.airedEpisodeCount > 0)
    .map((season) => season.seasonNumber)
    .sort((a, b) => a - b);

/**
 * Whether the card's picker asks for an episode: on Watching, and on Watched
 * for a one-season series (Stopped part way…), where a season stop would be
 * All of it; else it asks for a season
 */
export const picksEpisode = (
  mode: 'watched' | 'watching',
  seasons: ReadonlyArray<number>,
) => mode === 'watching' || seasons.length === 1;

/** Runs a write through the marking commands, with their toast and Undo */
export function applyAnswer(
  marking: Pick<
    MarkingCommands,
    'markSeen' | 'markUpTo' | 'stopAt' | 'toggleList' | 'unmarkScope'
  >,
  seriesId: number,
  title: string,
  write: WelcomeWrite,
) {
  switch (write.kind) {
    case 'markSeen':
      marking.markSeen(seriesId, title);
      return;
    case 'markUpTo':
      marking.markUpTo(
        seriesId,
        write.ref,
        { kind: 'unknown' },
        { omitWhen: true },
      );
      return;
    case 'stopAt':
      marking.stopAt(seriesId, write.ref, title);
      return;
    case 'unmarkScope':
      void marking.unmarkScope(seriesId);
      return;
    case 'watchlist':
      marking.toggleList(seriesId, 'watchlist', title);
      return;
  }
}

/**
 * The marking state a tile's worded state stands for: the baseline the
 * tab's marks are read against (`liveControlState`). The server words the
 * tile; this tab only knows better once it has seeded the series.
 */
function baselineOf(state: AppWelcomeState): ControlState {
  switch (state?.kind) {
    case undefined:
      return NEW_TO_YOU;
    case 'watchlist':
      return { kind: 'watchlist', onWatchlist: true };
    case 'up-to-date':
      return { kind: 'up-to-date', nextAirDate: null, onWatchlist: false };
    case 'finished':
      return { kind: 'finished', onWatchlist: false };
    // a stop is In progress; the library ids say it is stopped
    case 'stopped':
    case 'watching':
      return {
        kind: 'watching',
        next: null,
        onWatchlist: false,
        seasonTotal: null,
        seasonWatched: null,
      };
  }
}

/** A stop this tab knows the marks of, worded by where it is (`stoppedPlace`) */
function stoppedStateOf(view: SeriesBase): AppWelcomeState {
  const at = parseCode(stoppedPlace(view, true)?.code ?? '');
  if (!at) {
    return stoppedState(null);
  }
  const seasonEnd =
    airedInSeason(view, at.seasonNumber).at(-1)?.episodeNumber ===
    at.episodeNumber;
  return stoppedState(stopPlaceOf(at, seasonEnd));
}

/**
 * A tile's state now: the server's words until this tab has the series'
 * marks (a press seeds it), then the marks' own (a mark, an Undo, a mark
 * anywhere in the tab), worded the same way (`welcomeStateOf`)
 */
export function liveTileState(
  server: AppWelcomeState,
  view: SeriesBase | undefined,
  library: LibraryIds | null,
  seriesId: number,
): AppWelcomeState {
  const baseline = baselineOf(server);
  const live = liveControlState(baseline, view, library, seriesId);
  if (live === baseline) {
    return server;
  }
  return view && live.kind === 'watching' && isStopped(view.prefs)
    ? stoppedStateOf(view)
    : welcomeStateOf(live);
}
