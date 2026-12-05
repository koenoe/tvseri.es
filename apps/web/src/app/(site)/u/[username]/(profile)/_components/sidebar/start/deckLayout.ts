/**
 * The deck's layout, shared with Pick one's placeholder (a
 * server placeholder can't read values from the client deck's modules).
 */

export const DECK_FRAME =
  'relative flex flex-col items-center gap-[18px] overflow-hidden rounded-16 bg-black/22 px-4 pb-5';
/** Above the fan: the source badge, or more air without one */
export const DECK_TOP_WITH_BADGE = 'pt-5';
export const DECK_TOP = 'pt-[26px]';

export const DECK_FAN = 'relative -my-2 h-[198px] w-[132px] scale-[0.8]';
export const DECK_CARD = 'absolute inset-0 overflow-hidden rounded-14';

/**
 * As wide as the card: a centred flex item is as wide as its content's
 * narrowest, and a title that never wraps is its whole length, so a long one
 * overran the card on both sides (the network's logo cut) instead of truncating
 */
export const DECK_FACE =
  'relative flex w-full flex-col items-center gap-3 text-center';
export const DECK_BUTTONS = 'relative flex items-center gap-3';
/** Pick again's padding (an icon-led large button): the icon's side 2px closer */
export const DECK_PICK = 'px-4 has-[>svg:first-child]:pl-3.5';
