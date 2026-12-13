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
  type WelcomeAnswer,
  writeFor,
} from '@/lib/welcome/answers';

import { useTiles } from './TilesContext';

/**
 * Runs a card's or a tile's answer through the existing marking path
 * (undated, its toast and Undo): the series is read into the tab first
 * (`ensureSeries`; a hover usually did), then the answer becomes the write
 * its marks call for (`writeFor`). The watched step's own marks count
 * there (`markedHere`).
 */
export default function useAnswer() {
  const marking = useMarking();
  const store = useMarkingStoreApi();
  const { markedHere } = useTiles();
  return useCallback(
    async (
      tile: Pick<AppWelcomeTile, 'seriesId' | 'title'>,
      answer: WelcomeAnswer,
      step: 'watched' | 'watching',
    ) => {
      if (step === 'watched' && answer.kind !== 'remove') {
        markedHere(tile.seriesId);
      }
      const seeded = await ensureSeries(store, tile.seriesId);
      const view = seeded ? store.getState().series[tile.seriesId]?.view : null;
      if (!view) {
        showToast({ title: SAVE_FAILED, tone: 'error' });
        return;
      }
      const write = writeFor(answer, view);
      if (write) {
        applyAnswer(marking, tile.seriesId, tile.title, write);
      }
    },
    [marking, markedHere, store],
  );
}
