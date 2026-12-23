import { REDUCED_MOTION } from '@/lib/media/breakpoints';
import { matchesNow } from '@/lib/media/useMediaQuery';

import { SHEET_EASE_CSS } from './ease';

/** The sheet's pace: a pressed control opening into what replaced it */
const GROW_MS = 280;

type Look = Readonly<{
  /** ms; a picture filling a section takes longer than a button */
  duration?: number;
  /** The corners at both ends; a pill's unless given */
  radius?: number;
}>;

/** `element` clipped to `box`, and to its own; null where nothing can move */
function clips(element: HTMLElement, box: DOMRect, radius?: number) {
  if (typeof element.animate !== 'function' || matchesNow(REDUCED_MOTION)) {
    return null;
  }
  const own = element.getBoundingClientRect();
  if (own.width === 0 || own.height === 0) {
    return null;
  }
  const round = `round ${radius ?? Math.min(box.height, own.height) / 2}px`;
  const inset = [
    Math.max(0, box.top - own.top),
    Math.max(0, own.right - box.right),
    Math.max(0, own.bottom - box.bottom),
    Math.max(0, box.left - own.left),
  ]
    .map((px) => `${px}px`)
    .join(' ');
  return {
    atBox: { clipPath: `inset(${inset} ${round})` },
    whole: { clipPath: `inset(0px 0px 0px 0px ${round})` },
  };
}

/**
 * What a press turned into opens out of the pressed control: `element` is
 * clipped to `from` (the control's box, read at the press) and opens to its
 * own box, as a pill. Clip only, so nothing around it moves. Not with
 * reduced motion, nor without Web Animations.
 *
 * @example
 * growFromBox(single, pressedButton.getBoundingClientRect());
 */
export function growFromBox(
  element: HTMLElement,
  from: DOMRect,
  { duration = GROW_MS, radius }: Look = {},
) {
  const clip = clips(element, from, radius);
  return clip
    ? element.animate([clip.atBox, clip.whole], {
        duration,
        easing: SHEET_EASE_CSS,
      })
    : null;
}

/** The way back: `element` closes to `to` and holds there, for its owner to take away */
export function shrinkToBox(
  element: HTMLElement,
  to: DOMRect,
  { duration = GROW_MS, radius }: Look = {},
) {
  const clip = clips(element, to, radius);
  return clip
    ? element.animate([clip.whole, clip.atBox], {
        duration,
        easing: SHEET_EASE_CSS,
        fill: 'forwards',
      })
    : null;
}
