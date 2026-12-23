/**
 * New this week's tile, shared by the tile and its ghost: a backdrop with the
 * series' poster in the corner, and its logo and facts beside it. The row
 * gives it its width and shape (`row-tiles-picture`).
 */

export const RELEASE_FRAME =
  'relative block aspect-(--tile-aspect) w-full overflow-hidden rounded-(--tile-radius)';

/** In the Card variant's corner, so it stands on the logo's foot line */
export const RELEASE_POSTER =
  'absolute bottom-4 left-4 z-2 h-21 w-14 rounded-8 sm:bottom-5 sm:left-5 sm:h-30 sm:w-20';

export const RELEASE_ART = { size: 'row', variant: 'card' } as const;

/**
 * The title art's foot with its left edge past the poster (an override: the
 * poster keeps the corner), 12px from it on a phone and 20 from sm
 */
export const RELEASE_BESIDE_POSTER = 'left-21 sm:left-30';
