/**
 * Your circle's boxes on the show page, shared by the real parts and their
 * ghosts so a ghost is the real part's size. Two places (`CircleVariant`):
 * a row in the Seen-before card while it shows, a line of its own where it
 * doesn't. The slots hold their box for the whole load (the pre-paint hint
 * shows them, `circle-card` and `circle-line` in globals.css): what streams
 * in never resizes them.
 */

export type CircleVariant = 'card' | 'line';

/** One named person: the meter, the name (it gives way first) and what they do */
export const PERSON =
  'inline-flex min-w-0 items-center gap-[7px] whitespace-nowrap';

/** The card's hairline: 12px above and below, under the question's row */
export const HAIRLINE = 'my-3 h-px bg-white/8';

type Boxes = Readonly<{ row: string; slot: string }>;

export const CIRCLE_BOXES: Readonly<Record<CircleVariant, Boxes>> = {
  card: {
    /** On the question's left edge, 24px */
    row: 'flex h-6 min-w-0 items-center gap-2.5 whitespace-nowrap text-meta text-white/70 md:pr-2',
    /**
     * The hairline (12 + 1 + 12) and the row (24), shown only with the
     * hint. Its own formatting context (`flow-root`), so the hairline's
     * margin stays inside the box whether the row is in or not.
     */
    slot: 'hidden h-[49px] circle-card:flow-root',
  },
  line: {
    /** 13/20 like a MetaRow, one line, as tall as the chip (30px; 44 on a phone, the tap target) */
    row: 'flex h-7.5 min-w-0 items-center gap-2.5 whitespace-nowrap text-meta text-white/80 max-md:h-11',
    /**
     * At the top of the prompt's slot, on the hero's rhythm: 26px from the
     * progress line's text to its text and from its text to the synopsis on
     * desktop, 20 on a phone (the progress box carries 16 / 8 under it and
     * centres its text in 10 / 12)
     */
    slot: 'hidden circle-line:block h-7.5 -mt-3 mb-2 max-md:h-11 md:-mt-[5px] md:mb-[21px]',
  },
};
