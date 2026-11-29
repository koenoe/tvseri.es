/**
 * From your circle's row of picks, shared by the row (`PickStage`) and its
 * placeholder (`FromYourCircleSkeleton`), so the ghost takes the row's box.
 * Not a client module, so the server skeleton gets the strings.
 *
 * One card in view and 64px of the next (30 on a phone): a card is the
 * width it can show minus a gap and the peek. On a phone the row runs to
 * both screen edges, like the profile's other phone scrollers, and its
 * cards snap at the gutter; from md it is the column's.
 */
export const PICK_FLOW =
  'flex gap-2.5 max-md:-mx-gutter max-md:px-gutter md:gap-4';

/** A card with others beside it: phones 318 of 390, desktop 772 of 852 */
export const PICK_WIDTH =
  'w-[calc(100%+var(--page-gutter)-40px)] md:w-[calc(100%-80px)]';

/** A single pick has the row to itself */
export const PICK_ALONE = 'w-full';

/** The card's box: the 400px stage each pick is drawn on */
export const PICK_BOX =
  'relative h-[400px] shrink-0 overflow-hidden rounded-14';

/**
 * `sizes` for a card's backdrop, from the widths above: the column is 852
 * from 1280 (the page's 1216 less the 300px sidebar and its 64px gap), the
 * window less 428 from lg, less the 64px gutters below it; from xl the
 * picture covers 78% of the card (`PickCard`)
 */
export const PICK_SIZES = {
  alone:
    '(min-width: 1280px) 664px, (min-width: 1024px) calc(100vw - 428px), calc(100vw - 64px)',
  row: '(min-width: 1280px) 603px, (min-width: 1024px) calc(100vw - 508px), (min-width: 768px) calc(100vw - 144px), calc(100vw - 72px)',
} as const;
