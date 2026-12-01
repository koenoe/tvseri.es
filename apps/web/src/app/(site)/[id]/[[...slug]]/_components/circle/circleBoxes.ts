/**
 * Your circle's boxes on the show page, shared by the real parts and their
 * ghosts so a ghost is the real part's size. The slots hold their box for
 * the whole load (the pre-paint hint shows them, `circle-card` and
 * `circle-line` in globals.css): what streams in never resizes them.
 */

/** One named person: the meter, the name and what they do */
export const PERSON = 'inline-flex items-center gap-[7px] whitespace-nowrap';

/**
 * The line: 13/20 like a MetaRow, one line, as tall as the chip (30px;
 * 44 on a phone, the tap target)
 */
export const LINE_ROW =
  'flex h-7.5 items-center gap-2.5 whitespace-nowrap text-meta text-white/80 max-md:h-11';

/**
 * The line's place at the top of the prompt's slot, on the hero's rhythm:
 * 26px from the progress line's text to its text and from its text to the
 * synopsis on desktop, 20 on a phone (the progress box carries 16 / 8 under
 * it and centres its text in 10 / 12)
 */
export const LINE_SLOT =
  'hidden circle-line:block h-7.5 -mt-3 mb-2 max-md:h-11 md:-mt-[5px] md:mb-[21px]';

/** The card's row: on the question's left edge, 24px */
export const CARD_ROW =
  'flex h-6 items-center gap-2.5 whitespace-nowrap text-meta text-white/70 md:pr-2';

/** The card's hairline: 12px above and below, under the question's row */
export const HAIRLINE = 'my-3 h-px bg-white/8';

/** The row's place in the card: hairline (12 + 1 + 12) and row (24), shown only with the hint */
export const CARD_SLOT = 'hidden h-[49px] circle-card:block';
