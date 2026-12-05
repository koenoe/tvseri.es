/**
 * The months below `md` (the year's strip takes over there), shared by the
 * drawings and their skeleton, laid out by the width they get (`MONTHS_GRID`)
 */
export const MONTHS_FRAME = '@container md:hidden';

/**
 * Three months a row, four once four fit at their drawn 103px with 16px
 * gaps (460px: a large phone or a tablet's card). Each month fills its
 * column (its viewBox keeps the squares square, gaps scaling with them) up
 * to `MONTH_FIT`'s cap. On a 390 phone (294px) the gap gives way first,
 * down to 6px, then the months shrink, so none runs into the next.
 */
export const MONTHS_GRID =
  'grid grid-cols-3 gap-x-[clamp(6px,(100%_-_309px)/2,14px)] gap-y-4 @min-[460px]:grid-cols-4 @min-[460px]:gap-x-4';

/** A month and its label, stacked */
export const MONTH_COLUMN = 'flex min-w-0 flex-col gap-1.5';

/**
 * A month's drawing (or its ghost) across its column, up to 160px (squares
 * of about 20px), so a wide card's squares never grow past legible
 */
export const MONTH_FIT = 'h-auto w-full max-w-[160px]';

/** A month's square, drawn (13px, 2px apart: 7 columns make 103px) */
export const MONTH_CELL = 13;
