'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { readAs } from '@/lib/api/readAs';
import { type WelcomeCard, WelcomeCardSchema } from '@/lib/welcome/card';

import type { Art } from '../_components/Ground';

/** One read per series for the tab: a card opened again draws at once */
const cards = new Map<number, Promise<WelcomeCard | null>>();

/** Services or region changed: cards re-read their streaming service and age rating */
export function forgetSeriesCards() {
  cards.clear();
}

/** Starts the read early (a tile's hover or focus), so the card opens drawn */
export function preloadSeriesCard(
  seriesId: number,
): Promise<WelcomeCard | null> {
  const known = cards.get(seriesId);
  if (known) {
    return known;
  }
  const read = readAs(
    fetch(`/api/me/welcome/series/${seriesId}`, { credentials: 'same-origin' }),
    WelcomeCardSchema,
  ).then((card) => {
    // a failed read is asked again next time, never remembered
    if (!card) {
      cards.delete(seriesId);
    }
    return card;
  });
  cards.set(seriesId, read);
  return read;
}

/**
 * Updates the welcome ground to the latest focused series' backdrop, ignoring
 * earlier in-flight card reads that settle out of order.
 */
export function useLatestArt(onArt: (art: Art | null) => void) {
  const latest = useRef<number | null>(null);
  return useCallback(
    (seriesId: number) => {
      latest.current = seriesId;
      void preloadSeriesCard(seriesId).then((card) => {
        if (latest.current === seriesId && card?.backdrop) {
          onArt({ color: card.backdropColor, image: card.backdrop });
        }
      });
    },
    [onArt],
  );
}

type Read = Readonly<{ card: WelcomeCard | null; id: number; done: boolean }>;

/**
 * The card's series (`GET /api/me/welcome/series/:id`): undefined while it
 * reads, null when it couldn't (the card still answers from the tile's own
 * title and poster).
 */
export default function useSeriesCard(
  seriesId: number | null,
): WelcomeCard | null | undefined {
  const [read, setRead] = useState<Read | null>(null);
  useEffect(() => {
    if (seriesId === null) {
      return;
    }
    let live = true;
    void preloadSeriesCard(seriesId).then((card) => {
      if (live) {
        setRead({ card, done: true, id: seriesId });
      }
    });
    return () => {
      live = false;
    };
  }, [seriesId]);
  if (seriesId === null || read?.id !== seriesId) {
    return undefined;
  }
  return read.card;
}
