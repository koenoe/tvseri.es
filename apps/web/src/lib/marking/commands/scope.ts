import type { EpisodeRef } from '@tvseri.es/schemas';

import {
  allSkippedMessage,
  SEEN_MESSAGE,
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

const scopeName = (seasonNumber?: number) =>
  seasonNumber === undefined ? WHOLE_SHOW : `Season ${seasonNumber}`;

/**
 * Scope marks: a season or the whole show at once, through the API's scope
 * mark and unmark, which leave skips skipped. The store takes what the API
 * answers for the scope, not the tab's guess.
 */
export function createScope(
  { actions, command, deps, run, store }: Core,
  { undoToast, unmarkToast }: UndoToasts,
  { markedToast }: Marks,
) {
  /** A mark of every open episode in `refs` with no date ("I don't remember") */
  const markScopeUnknown = (
    seriesId: number,
    refs: ReadonlyArray<EpisodeRef>,
  ) =>
    run(
      seriesId,
      [
        {
          kind: 'mark',
          records: Object.fromEntries(
            refs.map((ref) => [
              codeOf(ref),
              recordOf({ kind: 'unknown' }, deps.now()),
            ]),
          ),
        },
      ],
      () => actions.markScope({ seriesId, when: { kind: 'unknown' } }),
      { asSaved: true },
    );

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
        send: () => {
          const records = Object.fromEntries(
            open.map((ref) => [
              codeOf(ref),
              recordOf({ kind: 'now' }, deps.now()),
            ]),
          );
          return run(
            seriesId,
            [{ kind: 'mark', records }],
            () =>
              actions.markScope({
                seasonNumber,
                seriesId,
                when: { kind: 'now' },
              }),
            { asSaved: true },
          );
        },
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
        run(seriesId, [{ kind: 'prefs', patch }], () =>
          actions.updateSeriesPrefs(seriesId, { firstTrackingAnswered: true }),
        );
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
      return settledOf(
        command(seriesId, (prior) => {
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
            // Nothing open (markOpenScope found none) and nothing watched:
            // every aired episode is skipped, and skipped stays skipped
            deps.toast({
              title: allSkippedMessage(
                seasonNumber === undefined
                  ? undefined
                  : scopeName(seasonNumber),
              ),
            });
            return null;
          }
          return {
            send: () =>
              run(
                seriesId,
                [{ codes: watched.map(codeOf), kind: 'unmark' }],
                () =>
                  actions
                    .unmarkScope({ seasonNumber, seriesId })
                    .then((result) => {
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
        }),
      );
    },
  };
}
