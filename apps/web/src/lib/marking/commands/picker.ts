import type { EpisodeRef } from '@tvseri.es/schemas';

import { skippedMessage, unmarkedMessage, unskippedMessage } from '../copy';
import { codeOf, episodeState, isWatched } from '../progress';
import type { MarkingOp } from '../types';
import type { WhenChoice } from '../when';
import type { Core } from './core';
import type { Marks } from './marks';
import type { UndoToasts } from './undo';

/** The date picker's answers: a When marks, Skipped skips, Not watched clears */
export function createPicker(
  { command, runOps }: Core,
  { undoToast, unmarkToast }: UndoToasts,
  { markWith }: Marks,
) {
  /**
   * The picker's Skipped: every episode it names becomes skipped, so a
   * watched one is unmarked first (an explicit choice in the picker, which
   * shows each episode's current state; Undo restores it).
   */
  function skipEpisodes(
    seriesId: number,
    refs: ReadonlyArray<EpisodeRef>,
    what: string,
  ) {
    if (refs.length === 0) {
      return;
    }
    command(seriesId, (prior) => {
      const watched = refs.filter((ref) => isWatched(prior, ref));
      const ops: MarkingOp[] = [
        ...(watched.length > 0
          ? [{ codes: watched.map(codeOf), kind: 'unmark' } as const]
          : []),
        { codes: refs.map(codeOf), kind: 'skip' },
      ];
      return {
        send: () => runOps(seriesId, ops),
        toast: undoToast(
          seriesId,
          prior,
          refs,
          skippedMessage(what),
          'skipped',
        ),
      };
    });
  }

  /** The picker's Not watched: unmarks the watched, unskips the skipped */
  function clearEpisodes(
    seriesId: number,
    refs: ReadonlyArray<EpisodeRef>,
    what: string,
  ) {
    if (refs.length === 0) {
      return;
    }
    command(seriesId, (prior) => {
      const watched = refs.filter((ref) => isWatched(prior, ref));
      const skipped = refs.filter(
        (ref) => episodeState(prior, ref) === 'skipped',
      );
      const ops: MarkingOp[] = [
        ...(watched.length > 0
          ? [{ codes: watched.map(codeOf), kind: 'unmark' } as const]
          : []),
        ...(skipped.length > 0
          ? [{ codes: skipped.map(codeOf), kind: 'unskip' } as const]
          : []),
      ];
      return ops.length === 0
        ? null
        : {
            send: () => runOps(seriesId, ops),
            toast:
              // Nothing was watched: it was never marked, only skipped
              watched.length === 0
                ? undoToast(seriesId, prior, refs, unskippedMessage(what))
                : unmarkToast(
                    seriesId,
                    prior,
                    refs,
                    unmarkedMessage(what),
                    watched,
                  ),
          };
    });
  }

  /**
   * The date picker for one episode or a set: a When answer marks
   * (or re-dates) them all, Skipped makes them all skipped (watched ones
   * are unmarked first), Not watched clears them. `what` names them in the
   * toast ("S03E05 Children", "Season 3", "S03E06–S03E09").
   */
  function setWhen(
    seriesId: number,
    refs: ReadonlyArray<EpisodeRef>,
    choice:
      | WhenChoice
      | Readonly<{ kind: 'skip' }>
      | Readonly<{ kind: 'unmark' }>,
    what: string,
  ) {
    if (choice.kind === 'skip') {
      skipEpisodes(seriesId, refs, what);
    } else if (choice.kind === 'unmark') {
      clearEpisodes(seriesId, refs, what);
    } else {
      markWith(seriesId, refs, choice, what);
    }
  }

  return { setWhen };
}
