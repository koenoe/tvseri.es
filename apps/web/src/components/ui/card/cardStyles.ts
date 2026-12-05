/**
 * The one card, spelled out here once so a card on one page is never a hair off
 * one on another; a skeleton reuses these classes, so a card and its ghost
 * share a box. Brand or status surfaces (Connected apps, error and success
 * banners) and Home's, the profile's and the calendar's panels are not cards in
 * this sense and keep their own looks.
 */

/** The card's corner, on its own for a skeleton that draws its own fill */
export const CARD_RADIUS = 'rounded-16';

export const CARD_SURFACE = `${CARD_RADIUS} bg-white/4 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.06)]`;

export const CARD_PAD = 'p-5 md:p-6';

/** The header to the body of a card */
export const CARD_GAP = 'gap-4';

/** A card's kicker (the line above its title) */
export const CARD_KICKER = 'text-meta text-white/60';

export const CARD_TITLE = 'text-title-3';
