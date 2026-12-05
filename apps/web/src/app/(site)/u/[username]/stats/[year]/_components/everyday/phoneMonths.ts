/**
 * A phone's months, three a row, shared by the drawings and their skeleton.
 * Each month is drawn 103px wide (7 weeks of 13px squares, 2px apart) where
 * the row has room for 3 × 103 and 14px gaps (337px). Narrower (a 390
 * phone's card has 294px), the gap gives way first, down to 6px, then each
 * month scales to its column (its viewBox keeps the squares square), so no
 * month runs into the next or past the card.
 */
export const MONTHS_GRID =
  'grid grid-cols-3 gap-x-[clamp(6px,(100%_-_309px)/2,14px)] gap-y-4 md:hidden';

/** A month and its label, stacked */
export const MONTH_COLUMN = 'flex min-w-0 flex-col gap-1.5';

/** A month's drawing (or its ghost) in its column, never wider than drawn */
export const MONTH_FIT = 'h-auto w-full max-w-[103px]';

/** A month's square, drawn (13px, 2px apart: 7 columns make 103px) */
export const MONTH_CELL = 13;
