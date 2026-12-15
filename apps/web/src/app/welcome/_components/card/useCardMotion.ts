'use client';

import type { AppWelcomeTile } from '@tvseri.es/schemas';
import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import {
  LARGE_MOTION,
  type PanelMotion,
} from '@/components/ui/dialog/dialogMotion';
import {
  growFrom,
  isOnScreen,
  shrinkTo,
} from '@/components/ui/dialog/growMotion';
import useGrowMotion from '@/components/ui/dialog/useGrowMotion';

const viewport = () => ({
  height: window.innerHeight,
  width: window.innerWidth,
});

function tileBox(seriesId: number) {
  const tile = document.querySelector(`[data-welcome-tile="${seriesId}"]`);
  const box = tile?.getBoundingClientRect();
  return box && isOnScreen(box, viewport()) ? box : null;
}

const tileButton = (seriesId: number | null): HTMLElement | null =>
  seriesId
    ? document.querySelector<HTMLElement>(
        `[data-welcome-tile="${seriesId}"] button`,
      )
    : null;

/**
 * Grows the welcome's series focus card from its poster tile and shrinks it
 * back into the tile on close, sharing the episode modal's grow motion.
 */
export default function useCardMotion(
  tile: AppWelcomeTile | null,
  onClose: () => void,
) {
  const [shown, setShown] = useState<AppWelcomeTile | null>(null);
  const [wasOpen, setWasOpen] = useState(false);
  const [motion, setMotion] = useState<PanelMotion>(LARGE_MOTION);
  const grow = useGrowMotion();

  if (Boolean(tile) !== wasOpen) {
    setWasOpen(Boolean(tile));
    if (tile) {
      const box = tileBox(tile.seriesId);
      if (box) {
        grow.start(box, viewport());
      }
      const opening = box ? growFrom(box, viewport()) : LARGE_MOTION;
      setMotion({ ...opening, ...grow.styles });
    }
  }
  if (tile && tile.seriesId !== shown?.seriesId) {
    setShown(tile);
  }
  const current = tile ?? shown;
  const currentId = useRef<number | null>(current?.seriesId ?? null);
  useEffect(() => {
    currentId.current = current?.seriesId ?? null;
  }, [current]);

  const close = useCallback(
    (open: boolean) => {
      if (open) {
        return;
      }
      const id = currentId.current;
      const box = id ? tileBox(id) : null;
      if (box) {
        flushSync(() => {
          setMotion((previous) => ({
            ...previous,
            exit: shrinkTo(box, viewport()),
          }));
        });
      }
      onClose();
    },
    [onClose],
  );

  const restoreFocus = useCallback(() => tileButton(currentId.current), []);

  return { close, current, isOpen: Boolean(tile), motion, restoreFocus };
}
