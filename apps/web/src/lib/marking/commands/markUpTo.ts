import type { EpisodeRef } from '@tvseri.es/schemas';

import { callsFor, sequence } from '../chain';
import { upToWhat } from '../copy';
import { codeOf, upToPlan } from '../progress';
import { codesOp } from '../state';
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
  (
    seriesId: number,
    ref: EpisodeRef,
    choice: WhenChoice,
    options?: Readonly<{ omitWhen?: boolean }>,
  ) => {
    command(seriesId, (prior) => {
      const { mark: refs, unmark: later } = upToPlan(prior, ref);
      if (refs.length === 0 && later.length === 0) {
        return null;
      }
      const what = upToWhat(ref);
      const omitWhen = options?.omitWhen === true;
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
          const unmarked = codesOp('unmark', later.map(codeOf));
          const ops = [...marked.map((write) => write.op), ...unmarked];
          const calls = [
            ...marked.flatMap((write) => write.calls),
            ...callsFor(actions, seriesId, unmarked),
          ];
          return run(seriesId, ops, () => sequence(calls));
        },
        toast: markedToast({
          choice,
          omitWhen,
          prior,
          refs,
          releaseDates: !omitWhen,
          seriesId,
          unmarked: later,
          what,
        }),
      };
    });
  };
