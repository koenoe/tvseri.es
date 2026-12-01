/**
 * The one card: a calm panel for a settings group, a landing's end card, a
 * discovery card. Spelled out here once (16px radius, 4% fill, a 0.06 inset
 * ring) so a card on one page is never a hair off one on another; a
 * skeleton reuses these classes, so a card and its ghost share a box.
 * Brand or status surfaces (Connected apps, error and success banners) and
 * Home's, the profile's and the calendar's panels are not cards in this
 * sense and keep their own looks.
 */

/** The card's corner, on its own for a skeleton that draws its own fill */
export const CARD_RADIUS = 'rounded-16';

/** The surface: radius, fill and ring */
export const CARD_SURFACE = `${CARD_RADIUS} bg-white/4 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.06)]`;

/** Inside a card: 20px on a phone, 24px from md */
export const CARD_PAD = 'p-5 md:p-6';

/** The header to the body of a card */
export const CARD_GAP = 'gap-4';

/** A card's kicker (the line above its title) */
export const CARD_KICKER = 'text-meta text-white/60';

/** A card's title */
export const CARD_TITLE = 'text-title-3';
