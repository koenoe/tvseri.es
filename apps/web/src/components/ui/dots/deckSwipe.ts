import type { PanInfo } from 'motion/react';

import { PAGE_DOTS_ATTRIBUTE } from './dotStyles';

/** A horizontal move this long (px) is a swipe */
const SWIPE_DISTANCE = 40;

/**
 * Only the page's vertical scroll and pinch zoom are the browser's; a
 * sideways move is the deck's
 */
const SWIPE_STYLE = { touchAction: 'pan-y pinch-zoom' } as const;

/**
 * A finished touch as a step: 1 (swiped left, the next slide), -1 (swiped
 * right, the previous one) or 0 (a tap, or mostly vertical: a scroll).
 */
export function swipeStep(dx: number, dy: number): -1 | 0 | 1 {
  if (Math.abs(dx) < SWIPE_DISTANCE || Math.abs(dx) <= Math.abs(dy)) {
    return 0;
  }
  return dx < 0 ? 1 : -1;
}

/** The dots scrub on their own drag (`PageDots`) */
const onDots = (target: EventTarget | null) =>
  target instanceof Element &&
  target.closest(`[${PAGE_DOTS_ATTRIBUTE}]`) !== null;

/**
 * The swipe of a deck paged by dots (`PageDots`), for its `m` element under a
 * `MaxMotion` (the pan is domMax's): a horizontal touch swipe steps one slide
 * on release, and the deck shows it with its own switch. A mouse doesn't
 * swipe (the dots are its control), a move the browser took over (a pinch, an
 * edge swipe back) isn't one, and a drag on the dots is their scrub. Whether
 * the step wraps or stops at the ends is the deck's.
 */
export function deckSwipe(onStep: (step: -1 | 1) => void) {
  return {
    onPanEnd: (event: PointerEvent, info: PanInfo) => {
      if (
        event.pointerType !== 'touch' ||
        event.type === 'pointercancel' ||
        onDots(event.target)
      ) {
        return;
      }
      const step = swipeStep(info.offset.x, info.offset.y);
      if (step !== 0) {
        onStep(step);
      }
    },
    style: SWIPE_STYLE,
  };
}
