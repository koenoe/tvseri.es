import cn from '@/lib/cn';

export const THIS_WEEK_ID = 'this-week';
export const THIS_WEEK_TITLE_ID = `${THIS_WEEK_ID}-title`;
/** The row link's label: Home's only way to the calendar */
export const THIS_WEEK_LINK = 'Calendar';

/** On a phone the first three; the rest behind "N more this week" */
export const PHONE_SHOWN = 3;

/** A ticket a phone keeps folded (`WEEK_ITEM_FOLDED`) until the pill opens them */
export const foldedOnPhone = (index: number, open: boolean) =>
  !open && index >= PHONE_SHOWN;

/**
 * The tickets sit on Home's ground: their punched notches show it
 * (`Ticket`'s `--ticket-ground`)
 */
const ON_HOME_GROUND = '[--ticket-ground:var(--home-ground,var(--color-page))]';

/**
 * Desktop: 394px tickets so three fit the 1216px column without scrolling
 * (3 × 394 + 2 × 16 = 1214); 394 still leaves 214px for the text column,
 * keeping a watchlist tag on the date's line so tickets match their ghosts'
 * height.
 */
export const WEEK_RAIL = cn(
  ON_HOME_GROUND,
  // a phone's 12px between tickets is inside each one (`WEEK_ITEM`), so a
  // ticket that folds open brings its space with it
  'relative flex flex-col pt-6 pr-(--row-end) pb-6 pl-(--row-start)',
  'md:snap-x md:snap-mandatory md:scroll-pr-(--row-end) md:scroll-pl-(--row-start) md:flex-row md:gap-4 md:overflow-x-auto md:overscroll-x-contain md:scrollbar-none',
);
/** In the rail every ticket takes the row's height */
export const WEEK_ITEM =
  'max-md:pt-3 max-md:first:pt-0 md:flex md:w-[394px] md:shrink-0 md:snap-start md:*:flex-1';
export const WEEK_ITEM_FOLDED = cn(WEEK_ITEM, 'max-md:hidden');

/** The fold pill under the stack: 12px under the last ticket; the rail's 24 below it */
export const WEEK_FOLD = '-mt-3 flex justify-center pb-6 md:hidden';
