import { type EpisodeRef, episodeCode } from '@tvseri.es/schemas';

import { callsFor, sequence } from '../chain';
import { codeOf, upToPlan } from '../progress';
import type { MarkingOp } from '../types';
import { toMarkWhen, type WhenChoice } from '../when';
import type { Core } from './core';
import type { Marks } from './marks';

/**
 * "I'm up to…" (and the sheet's Up to here): marks every open episode up
 * to `ref` (earlier seasons included) and unmarks the later ones of its
 * season.
 */
export const createMarkUpTo =
  ({ actions, command, deps, run }: Core, { markedToast, markWrite }: Marks) =>
  (seriesId: number, ref: EpisodeRef, choice: WhenChoice) => {
    command(seriesId, (prior) => {
      const { mark: refs, unmark: later } = upToPlan(prior, ref);
      if (refs.length === 0 && later.length === 0) {
        return null;
      }
      const what = `up to ${episodeCode(ref)}`;
      return {
        // One run: the unmark is sent only after the whole mark saved (a
        // failed press must not still remove progress), and Try again
        // redoes both
        send: () => {
          const marked =
            refs.length > 0
              ? [
                  markWrite(
                    seriesId,
                    refs,
                    toMarkWhen(choice, deps.now(), deps.timeZone()),
                  ),
                ]
              : [];
          const unmarked: MarkingOp[] =
            later.length > 0
              ? [{ codes: later.map(codeOf), kind: 'unmark' }]
              : [];
          const ops = [...marked.map((write) => write.op), ...unmarked];
          const calls = [
            ...marked.flatMap((write) => write.calls),
            ...callsFor(actions, seriesId, unmarked),
          ];
          return run(seriesId, ops, () => sequence(calls));
        },
        toast: markedToast({
          choice,
          prior,
          refs,
          releaseDates: true,
          seriesId,
          unmarked: later,
          what,
        }),
      };
    });
  };
