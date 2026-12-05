import { EASE_OUT } from './ease';

/**
 * Something that replaces something else in place (a card's status line, a body
 * that swaps). Reduced motion drops the rise (`MotionProvider`); the fade
 * stays. A tab panel whose body swaps (bodies of different heights) takes
 * `SwapIn`; a tab's rail or grid of tiles takes `TAB_ARRIVE` (`tabArrive.ts`).
 */
export const SWAP_FROM = { opacity: 0, y: 6 } as const;

export const SWAP_IN = {
  opacity: 1,
  transition: { duration: 0.2, ease: EASE_OUT },
  y: 0,
} as const;

const SWAP_OUT = { opacity: 0, transition: { duration: 0.12 } } as const;

/**
 * A part inside (the status dot) that takes its own values under the same names
 * moves with the swap.
 */
export const SWAP_VARIANTS = {
  from: SWAP_FROM,
  in: SWAP_IN,
  out: SWAP_OUT,
} as const;

/**
 * The same rise in CSS, for content streamed in over its ghost: it plays when
 * the element is inserted (`@starting-style`), so the streamed HTML is never
 * hidden waiting for JavaScript. Put it on an element that mounts with the
 * content, never on the ghost.
 */
export const SWAP_ARRIVE =
  'transition-[opacity,translate] duration-200 ease-out starting:translate-y-1.5 starting:opacity-0';

/**
 * For a colour that can't sit on a layer of its own (a frame's ground under its
 * picture), with the property it moves.
 */
export const TINT_TIMING = 'duration-360 ease-out';

/** Colour means data is flowing, so it arrives and drains slowly. */
export const TINT_FADE = `transition-opacity ${TINT_TIMING}`;
