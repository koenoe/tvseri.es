import type { EpisodeCode } from '@tvseri.es/schemas';
import { type EpisodeRef, episodeCode } from '@tvseri.es/schemas';
import { isStopped } from '@tvseri.es/utils';
import { stoppedMessage } from '../copy';
import { codeOf, stopPlan } from '../progress';
import { codesOp, recordOf } from '../state';
import type { MarkingOp, WatchRecord } from '../types';
import type { Core } from './core';
import type { UndoToasts } from './undo';

/**
 * A partial watch told as history (the welcome's Stopped after S4 and
 * Stopped part way…): the episodes up to `ref` marked, undated, the later
 * ones off and the show stopped there, as one write the server sequences
 * (`stop-at`), so no mark lands after the stop and ends it. Its Undo puts
 * back the marks, the episodes it took off and the answer before the stop.
 */
export const createStopAt =
  ({ actions, command, deps, run }: Core, { markUndo }: UndoToasts) =>
  (seriesId: number, ref: EpisodeRef, title: string) =>
    command(
      seriesId,
      (prior) => {
        const plan = stopPlan(prior, ref);
        const code = episodeCode(ref);
        if (
          plan.mark.length === 0 &&
          plan.unmark.length === 0 &&
          isStopped(prior.prefs) &&
          prior.prefs?.stoppedAt?.code === code
        ) {
          return null;
        }
        return {
          send: () => {
            const now = deps.now();
            const records: Record<EpisodeCode, WatchRecord> = {};
            for (const mark of plan.mark) {
              records[codeOf(mark)] = recordOf({ kind: 'unknown' }, now);
            }
            const stored = prior.prefs?.stoppedAt;
            const ops: MarkingOp[] = [
              ...(plan.mark.length > 0
                ? [{ kind: 'mark', records } as const]
                : []),
              ...codesOp('unmark', plan.unmark.map(codeOf)),
              {
                kind: 'prefs',
                patch: {
                  paused: 'stop',
                  // where the API places it: the stop's last watch, its
                  // date kept for the same place
                  stoppedAt: stored?.code === code ? stored : { at: now, code },
                  waitSeason: null,
                },
              },
            ];
            return run(seriesId, ops, () =>
              actions.stopAt({ seriesId, upTo: ref }),
            );
          },
          toast: {
            action: markUndo(seriesId, prior, plan.mark, plan.unmark),
            icon: 'eye',
            title: stoppedMessage(title, code),
          },
        };
      },
      // an answer about the past, never a culmination
      { culminates: false },
    );
