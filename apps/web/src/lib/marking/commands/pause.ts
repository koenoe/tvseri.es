import type { PausedChoice, WaitSeason } from '@tvseri.es/schemas';
import { SNOOZE_MS } from '@tvseri.es/utils';

import { snoozedMessage, stoppedMessage } from '../copy';
import { placeToStop } from '../stop';
import type { ToastInput } from '../toasts';
import type { MarkingOp } from '../types';
import type { Core } from './core';
import { stopFor } from './stopFor';

/**
 * Stop, snooze and resume: a pref write, never a mark. The show's prefs
 * and every list change at once and roll back with the error toast when
 * the API refuses; stop and snooze toast with Undo.
 */
export function createPause({
  actions,
  deps,
  enqueue,
  failureToast,
  signedIn,
  store,
  view,
}: Core) {
  /**
   * A stop, a snooze, their Undo or Watching again: the prefs change at once (the
   * seeded view's, for the Remote and the hero line; every list's, through
   * `stopFor`), the pref is written, a refusal rolls back with the error
   * toast. An unseeded show (a Paused row) changes its lists only. Answers
   * the prefs as stored, or null when refused.
   */
  async function writeStop(
    seriesId: number,
    patch: Readonly<{
      // Undo puts back whatever answer the stop replaced
      paused: PausedChoice | null;
      waitSeason?: WaitSeason | null;
    }>,
  ) {
    const current = view(seriesId);
    const stoppedAt =
      patch.paused === 'stop' && current
        ? placeToStop(current, deps.now())
        : undefined;
    const op: MarkingOp = {
      kind: 'prefs',
      patch: {
        ...patch,
        ...(stoppedAt !== undefined && { stoppedAt }),
        // the API dates a snooze's end; any other answer ends it
        snoozedUntil: patch.paused === 'snooze' ? deps.now() + SNOOZE_MS : null,
        // a stopped or snoozed show waits for nothing (the API ends it in
        // the same write)
        ...((patch.paused === 'stop' || patch.paused === 'snooze') && {
          waitSeason: null,
        }),
      },
    };
    const id = current ? store.getState().begin(seriesId, op) : null;
    const rollBack = stopFor(store, seriesId, [op]);
    const result = await enqueue(seriesId, () =>
      actions.updateSeriesPrefs(seriesId, {
        paused: patch.paused,
        ...(patch.waitSeason !== undefined && {
          waitSeason: patch.waitSeason?.season ?? null,
        }),
      }),
    );
    if (result.ok) {
      if (id !== null) {
        // dated, so a page read before this write can't seed the old prefs back
        store.getState().settle(seriesId, id, [], result.at);
      }
      return result.data;
    }
    if (id !== null) {
      store.getState().fail(seriesId, id);
    }
    rollBack([]);
    failureToast(result);
    return null;
  }

  /**
   * A stop or a snooze: the pref written, then its toast (`toastOf`), whose
   * Undo puts the prefs back as they were (the wait it ended too). Resolves
   * whether the API took it.
   */
  async function pauseWith(
    seriesId: number,
    paused: 'stop' | 'snooze',
    toastOf: (
      stored: NonNullable<Awaited<ReturnType<typeof writeStop>>>,
      undo: () => ReturnType<typeof writeStop>,
    ) => ToastInput,
  ): Promise<boolean> {
    if (!signedIn()) {
      return false;
    }
    const prior = view(seriesId)?.prefs;
    const stored = await writeStop(seriesId, { paused });
    if (!stored) {
      return false;
    }
    const wait = prior?.waitSeason ?? null;
    const undo = () =>
      writeStop(seriesId, {
        paused: prior?.paused ?? null,
        ...(wait && { waitSeason: wait }),
      });
    deps.toast(toastOf(stored, undo));
    return true;
  }

  return {
    /**
     * Watching again (Q latched, Select on the Stopped shelf) and Back to
     * watching (a snoozed show's Q): Keep, so Paused asks only after new
     * watching; the place stays for a stop at the same spot. Quiet, as B's
     * unlatch.
     */
    async resume(seriesId: number): Promise<boolean> {
      if (!signedIn()) {
        return false;
      }
      return (await writeStop(seriesId, { paused: 'keep' })) !== null;
    },

    /**
     * Snooze (Paused's Snooze): the `paused: 'snooze'` pref, which the API
     * dates to end in 3 months (`snoozedUntil`). The toast says when it is
     * back, and its Undo puts the prefs back as they were. A lane that let
     * the show go takes it back at once (`onUndo`, optimistic); the page
     * refreshes only once the write has landed (`onUndone`), and a refused
     * write puts the snooze back (`onUndoFailed`). Back to watching is
     * `resume`. Resolves whether the API took it.
     */
    snooze(
      seriesId: number,
      title: string,
      options: Readonly<{
        onUndo?: () => void;
        onUndoFailed?: () => void;
        onUndone?: () => void;
      }> = {},
    ): Promise<boolean> {
      return pauseWith(seriesId, 'snooze', (stored, undo) => ({
        action: {
          label: 'Undo',
          onClick: () => {
            options.onUndo?.();
            // the page refreshes only once the write has landed, or it would
            // read the snooze still in place
            void undo().then((undone) => {
              if (undone) {
                options.onUndone?.();
              } else {
                options.onUndoFailed?.();
              }
            });
          },
        },
        title: snoozedMessage(
          title,
          stored.snoozedUntil ?? deps.now() + SNOOZE_MS,
        ),
      }));
    },

    /**
     * Stopped (Paused's Stopped, the Remote's Q): the `paused: 'stop'` pref,
     * placed by the API at the last watch. The show keeps its lists and
     * leaves every lane at once; the toast says where ("Stopped The Bear at
     * S02E03"), on a first stop ever who sees it, and its Undo puts the
     * prefs back as they were (the wait the stop ended too). Resolves
     * whether the API took it.
     */
    stop(seriesId: number, title: string): Promise<boolean> {
      return pauseWith(seriesId, 'stop', (stored, undo) => ({
        action: {
          label: 'Undo',
          onClick: () => {
            void undo();
          },
        },
        title: stoppedMessage(title, stored.stoppedAt?.code ?? null),
      }));
    },
  };
}
