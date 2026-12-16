'use client';

import type { AppWelcomeTile } from '@tvseri.es/schemas';
import { useCallback } from 'react';

import { showToast } from '@/components/ui/toast/showToast';
import { SAVE_FAILED } from '@/lib/actions/saveFailed';
import { ensureSeries } from '@/lib/marking/ensureSeries';
import { useMarkingStoreApi } from '@/lib/marking/MarkingProvider';
import useMarking from '@/lib/marking/useMarking';
import {
  applyAnswer,
  provisionalState,
  type WelcomeAnswer,
  writeFor,
} from '@/lib/welcome/answers';

import { useTiles } from './TilesContext';

/**
 * Runs a card's or a tile's answer through the existing marking path
 * (undated, its toast and Undo): applies the optimistic tile state on frame 1
 * before ensuring the series is seeded, then runs the write (`writeFor`) and
 * hands back to the live marking store (or rolls back on failure).
 */
export default function useAnswer() {
  const marking = useMarking();
  const store = useMarkingStoreApi();
  const {
    clearProvisional,
    markedHere,
    markRemoved,
    seenHere,
    setProvisional,
    unmarkHere,
  } = useTiles();
  return useCallback(
    async (
      tile: Pick<AppWelcomeTile, 'seriesId' | 'title'>,
      answer: WelcomeAnswer,
      step: 'watched' | 'watching',
    ) => {
      const addedHere =
        step === 'watched' &&
        answer.kind !== 'remove' &&
        !seenHere.has(tile.seriesId);
      // A remove, or an answer on Watching, takes it off Watched (`welcomeTileWords`)
      const leavesWatched =
        seenHere.has(tile.seriesId) &&
        (answer.kind === 'remove' || step === 'watching');
      if (addedHere) {
        markedHere(tile.seriesId);
      } else if (leavesWatched) {
        unmarkHere(tile.seriesId);
      }
      // Where it was picked, as it was before this answer: for a failed
      // seed, and for the toast's Undo
      let putBack: (() => void) | null = null;
      if (addedHere) {
        putBack = () => unmarkHere(tile.seriesId);
      } else if (leavesWatched) {
        putBack = () => markedHere(tile.seriesId);
      }
      const token = setProvisional(tile.seriesId, provisionalState(answer));
      const seeded = await ensureSeries(store, tile.seriesId);
      const view = seeded ? store.getState().series[tile.seriesId]?.view : null;
      if (!view) {
        putBack?.();
        clearProvisional(tile.seriesId, token);
        showToast({ title: SAVE_FAILED, tone: 'error' });
        return;
      }
      const write = writeFor(answer, view);
      if (write) {
        if (answer.kind === 'remove') {
          markRemoved();
        }
        applyAnswer(marking, tile.seriesId, tile.title, write);
        marking.onNextUndo(tile.seriesId, putBack);
      }
      clearProvisional(tile.seriesId, token);
    },
    [
      clearProvisional,
      marking,
      markedHere,
      markRemoved,
      seenHere,
      setProvisional,
      store,
      unmarkHere,
    ],
  );
}
