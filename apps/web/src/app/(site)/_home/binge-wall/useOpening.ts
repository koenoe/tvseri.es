import { usePresence, usePresenceData } from 'motion/react';
import { useLayoutEffect, useRef } from 'react';

import { closeTo, type OpenedParts, openFrom } from './openMotion';

/**
 * The opened picture's way in and out: out of its tile, focus on Close, and
 * back into the tile, or away where it stands when the wall itself moves
 * (`AnimatePresence`, its `custom`).
 */
export default function useOpening(tile: HTMLElement) {
  const [present, leave] = usePresence();
  const toTile: boolean = usePresenceData() ?? true;
  const frame = useRef<HTMLDivElement>(null);
  const pictures = useRef<HTMLSpanElement>(null);
  const shade = useRef<HTMLSpanElement>(null);
  /** Null until it has opened */
  const opening = useRef<ReadonlyArray<Animation> | null>(null);

  const parts = (): OpenedParts | null =>
    frame.current && pictures.current && shade.current
      ? {
          frame: frame.current,
          pictures: [
            ...pictures.current.querySelectorAll<HTMLElement>(
              'span[data-picture]',
            ),
          ],
          shade: shade.current,
          words: [
            ...frame.current.querySelectorAll<HTMLElement>(
              '[data-opened-words]',
            ),
          ],
        }
      : null;

  // Before the first paint: the picture starts where its tile is, and moves
  // out of the tree when the way back is done. Layout effects, as both read
  // boxes that only exist once it is in the page. Once: Next keeps a left page
  // in a hidden `<Activity>` and runs its effects again on Back, where the
  // picture stands as it was left.
  // biome-ignore lint/correctness/useExhaustiveDependencies: once per opening
  useLayoutEffect(() => {
    const drawn = opening.current ? null : parts();
    if (drawn) {
      opening.current = openFrom(drawn, tile);
      drawn.frame
        .querySelector<HTMLElement>('button')
        ?.focus({ preventScroll: true });
    }
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: once per closing
  useLayoutEffect(() => {
    if (present) {
      return;
    }
    const drawn = parts();
    if (drawn) {
      closeTo(drawn, tile, opening.current ?? [], toTile, leave);
    } else {
      leave();
    }
  }, [present]);

  return { frame, pictures, present, shade, toTile };
}
