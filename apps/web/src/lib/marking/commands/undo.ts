import type { EpisodeRef } from '@tvseri.es/schemas';

import { codeOf } from '../progress';
import { restoreOps } from '../state';
import { stopRestoredBy, stopUndoneBy } from '../stop';
import type { ToastInput, Undoable } from '../toasts';
import type { SeriesBase } from '../types';
import { waitRestoredBy } from '../wait';
import type { Core } from './core';
import { notThisShowOffer } from './notThisShow';

/**
 * Undo, and the toasts that carry it: Undo puts back exactly the episodes
 * a write touched, as `prior` had them, with the wait or stop that write
 * ended. Never new watching: it runs as a restore.
 */
export function createUndo(core: Core) {
  const { merge, runOps, view } = core;
  const notThisShow = notThisShowOffer(core);

  function undo({ codes, prior, seriesId }: Undoable) {
    merge.end();
    const current = view(seriesId);
    if (!current) {
      return;
    }
    // A mark that ended the wait for the full season puts it back with it,
    // one that ended a stop stops the show again, at the same place, and
    // one that stopped it (`stopAt`) puts back the answer before
    const restored = waitRestoredBy(prior, current);
    const stop = stopRestoredBy(prior, current) ?? stopUndoneBy(prior, current);
    const ops = [
      ...restoreOps(prior, current, codes),
      ...(restored ? [restored] : []),
      ...(stop ? [stop] : []),
    ];
    if (ops.length > 0) {
      void runOps(seriesId, ops);
    }
  }

  /** Undo for a write to `refs` (and the later episodes it unmarked) */
  const markUndo = (
    seriesId: number,
    prior: SeriesBase,
    refs: ReadonlyArray<EpisodeRef>,
    unmarked: ReadonlyArray<EpisodeRef> = [],
  ) => {
    const codes = [...refs, ...unmarked].map(codeOf);
    return { label: 'Undo', onClick: () => undo({ codes, prior, seriesId }) };
  };

  /** A toast that names a change to `refs`, with Undo back to `prior` */
  const undoToast = (
    seriesId: number,
    prior: SeriesBase,
    refs: ReadonlyArray<EpisodeRef>,
    title: string,
    icon: NonNullable<ToastInput['icon']> = 'eye',
  ): ToastInput => ({
    action: markUndo(seriesId, prior, refs),
    icon,
    title,
  });

  /**
   * An unmark's toast: Undo, and Not this show when what it unmarked
   * (`unmarked`, else `refs`) came from a sync
   */
  const unmarkToast = (
    seriesId: number,
    prior: SeriesBase,
    refs: ReadonlyArray<EpisodeRef>,
    title: string,
    unmarked: ReadonlyArray<EpisodeRef> = refs,
  ): ToastInput => {
    const offer = notThisShow(seriesId, prior, unmarked);
    return {
      ...undoToast(seriesId, prior, refs, title),
      ...(offer ? { secondaryAction: offer } : {}),
    };
  };

  return { markUndo, undoToast, unmarkToast };
}

export type UndoToasts = ReturnType<typeof createUndo>;
