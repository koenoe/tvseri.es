'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import type { WelcomeCard } from '@/lib/welcome/card';

import type { Art } from '../_components/Ground';
import { usePreloadCard } from './TilesContext';

/**
 * Updates the welcome ground to the latest focused series' backdrop, ignoring
 * earlier in-flight card reads that settle out of order.
 */
export function useLatestArt(onArt: (art: Art | null) => void) {
  const preloadCard = usePreloadCard();
  const latest = useRef<number | null>(null);
  return useCallback(
    (seriesId: number) => {
      latest.current = seriesId;
      void preloadCard(seriesId).then((card) => {
        if (latest.current === seriesId && card?.backdrop) {
          onArt({ color: card.backdropColor, image: card.backdrop });
        }
      });
    },
    [onArt, preloadCard],
  );
}

type Read = Readonly<{ card: WelcomeCard | null; id: number; done: boolean }>;

/**
 * The card's series (`GET /api/welcome/series/:id`): undefined while it
 * reads, null when it couldn't (the card still answers from the tile's own
 * title and poster).
 */
export default function useSeriesCard(
  seriesId: number | null,
): WelcomeCard | null | undefined {
  const preloadCard = usePreloadCard();
  const [read, setRead] = useState<Read | null>(null);
  useEffect(() => {
    if (seriesId === null) {
      return;
    }
    let live = true;
    void preloadCard(seriesId).then((card) => {
      if (live) {
        setRead({ card, done: true, id: seriesId });
      }
    });
    return () => {
      live = false;
    };
  }, [preloadCard, seriesId]);
  if (seriesId === null || read?.id !== seriesId) {
    return undefined;
  }
  return read.card;
}
