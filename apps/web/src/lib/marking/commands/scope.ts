import type { EpisodeRef } from '@tvseri.es/schemas';

import {
  allSkippedMessage,
  SEEN_MESSAGE,
  scopeName,
  seenMessage,
  unmarkedMessage,
  WHOLE_SHOW,
} from '../copy';
import {
  airedInSeason,
  airedRegularEpisodes,
  codeOf,
  openEpisodes,
  openInSeason,
  parseCode,
  seriesProgress,
  watchedInSeason,
} from '../progress';
import { recordOf } from '../state';
import type { SeriesBase } from '../types';
import { type Core, type Started, settledOf } from './core';
import type { Marks } from './marks';
import type { UndoToasts } from './undo';

/**
 * Scope marks: a season or the whole show at once, through the API's scope
 * mark and unmark, which leave skips skipped. The store takes what the API
 * answers for the scope, not the tab's guess.
 */
export function createScope(
  { actions, command, deps, run, savePrefs, store }: Core,
  { undoToast, unmarkToast }: UndoToasts,
  { markedToast }: Marks,
) {
  /**
   * The API's scope mark of a season or the whole show (`scope`), drawn at
   * once as a mark of its open `refs`; the store then takes the scope as the
   * API answers it (`asSaved`)
   */
  const markScope = (
    refs: ReadonlyArray<EpisodeRef>,
    scope: Readonly<{
      seasonNumber?: number;
      seriesId: number;
      when: Readonly<{ kind: 'now' } | { kind: 'unknown' }>;
    }>,
  ) =>
    run(
      scope.seriesId,
      [
        {
          kind: 'mark',
          records: Object.fromEntries(
            refs.map((ref) => [codeOf(ref), recordOf(scope.when, deps.now())]),
          ),
        },
      ],
      () => actions.markScope(scope),
      { asSaved: true },
    );

  /** A mark of every open episode in `refs` with no date ("I don't remember") */
  const markScopeUnknown = (
    seriesId: number,
    refs: ReadonlyArray<EpisodeRef>,
  ) => markScope(refs, { seriesId, when: { kind: 'unknown' } });

  /**
   * Marks what is open in a season or the whole show Just now; skipped
   * episodes stay skipped (the API's scope mark leaves them too). `'nothing'`
   * when nothing is open.
   */
  function markOpenScope(seriesId: number, seasonNumber?: number): Started {
    return command(seriesId, (prior) => {
      const open =
        seasonNumber === undefined
          ? openEpisodes(prior)
          : openInSeason(prior, seasonNumber);
      if (open.length === 0) {
        return null;
      }
      const what = scopeName(seasonNumber);
      return {
        send: () =>
          markScope(open, { seasonNumber, seriesId, when: { kind: 'now' } }),
        toast: markedToast({
          choice: { kind: 'now' },
          prior,
          refs: open,
          releaseDates: true,
          seriesId,
          what,
        }),
      };
    });
  }

  /**
   * Unmarks every watched episode of a season or the whole show (its
   * specials kept, the API's rule), whatever is still open; the skips stay.
   * Nothing to unmark: nothing happens (every aired one skipped says so).
   */
  function unmarkWatched(seriesId: number, seasonNumber?: number): Started {
    return command(seriesId, (prior) => {
      const aired =
        seasonNumber === undefined
          ? airedRegularEpisodes(prior)
          : airedInSeason(prior, seasonNumber);
      // The whole show keeps its specials (the API's rule)
      const watchedIn = (series: SeriesBase) =>
        seasonNumber === undefined
          ? Object.keys(series.watched).flatMap((code) => {
              const ref = parseCode(code);
              return ref && ref.seasonNumber > 0 ? [ref] : [];
            })
          : watchedInSeason(series, seasonNumber);
      const watched = watchedIn(prior);
      if (aired.length === 0) {
        return null;
      }
      if (watched.length === 0) {
        // Nothing watched: from the eye (nothing open either) every aired
        // episode is skipped, and skipped stays skipped
        deps.toast({
          title: allSkippedMessage(
            seasonNumber === undefined ? undefined : scopeName(seasonNumber),
          ),
        });
        return null;
      }
      return {
        send: () =>
          run(seriesId, [{ codes: watched.map(codeOf), kind: 'unmark' }], () =>
            actions.unmarkScope({ seasonNumber, seriesId }).then((result) => {
              // The API unmarked the scope as it has it: the base
              // (server truth) now, not the view at the press
              const base = store.getState().series[seriesId]?.base;
              return result.ok && base
                ? { ...result, data: { unmarked: watchedIn(base) } }
                : result;
            }),
          ),
        toast: unmarkToast(
          seriesId,
          prior,
          watched,
          unmarkedMessage(scopeName(seasonNumber)),
        ),
      };
    });
  }

  return {
    /**
     * The first-tracking prompt: Just starting / Not now save the answer;
     * "Finished it all" marks every aired episode "I don't remember".
     */
    answerFirstTracking(
      seriesId: number,
      answer: 'starting' | 'not-now' | 'finished',
    ) {
      const patch = { firstTrackingAnsweredAt: deps.now() };
      const saveAnswer = () =>
        savePrefs(seriesId, patch, { firstTrackingAnswered: true });
      if (answer !== 'finished') {
        void saveAnswer();
        return;
      }
      command(
        seriesId,
        (prior) => {
          const refs = openEpisodes(prior);
          return {
            // Two writes, two runs: a failed mark never takes the answer back.
            send: () =>
              Promise.all([saveAnswer(), markScopeUnknown(seriesId, refs)]),
            toast: markedToast({
              choice: { kind: 'unknown' },
              prior,
              refs,
              releaseDates: true,
              seriesId,
              what: WHOLE_SHOW,
            }),
          };
        },
        { culminates: false },
      );
    },

    /**
     * "Seen it" and "Already seen": I have seen this, stop suggesting it.
     * Marks every open aired episode with no date ("I don't remember", as
     * "Finished it all"), so nothing enters this year's stats or the dated
     * history; episodes already watched keep their dates and skipped ones
     * stay skipped (the API adds only what is open). A finished show is
     * left as it is, never unmarked: the press says it is already seen (or,
     * with every aired episode skipped and none watched, says that). The
     * toast names the show; its Undo removes exactly what this press added.
     */
    markSeen(seriesId: number, title: string) {
      command(
        seriesId,
        (prior) => {
          const open = openEpisodes(prior);
          if (open.length === 0) {
            // Nothing left to mark: say why, the button itself never changes.
            // Aired, all skipped and none watched is not seen: skipped stays
            // skipped
            const progress = seriesProgress(prior);
            deps.toast({
              title:
                progress.aired > 0 && !progress.isFinished
                  ? allSkippedMessage()
                  : SEEN_MESSAGE,
            });
            return null;
          }
          return {
            send: () => markScopeUnknown(seriesId, open),
            toast: undoToast(seriesId, prior, open, seenMessage(title)),
          };
        },
        { culminates: false },
      );
    },

    /**
     * A season (`seasonNumber`) or the whole show: marks everything open Just
     * now, skipped episodes left skipped, or unmarks it all when done (no
     * aired episode open, one watched at least: the show's Finished rule, so
     * a scope finished through skips is unmarked, its skips never turned
     * into watches). A scope the store knows no aired episodes for (an
     * unknown season, a show before its premiere) is never unmarked from
     * here; one whose aired episodes are all skipped changes nothing and
     * says so.
     */
    toggleScope(seriesId: number, seasonNumber?: number): Promise<unknown> {
      const opened = markOpenScope(seriesId, seasonNumber);
      if (opened !== 'nothing') {
        return settledOf(opened);
      }
      // markOpenScope found the view and a signed-in viewer
      return settledOf(unmarkWatched(seriesId, seasonNumber));
    },

    /**
     * The welcome's Remove: every watched episode of a season or the whole
     * show unmarked, with Undo, where the eye (`toggleScope`) would mark what
     * is still open
     */
    unmarkScope(seriesId: number, seasonNumber?: number): Promise<unknown> {
      return settledOf(unmarkWatched(seriesId, seasonNumber));
    },
  };
}
