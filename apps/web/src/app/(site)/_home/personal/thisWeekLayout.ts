import cn from '@/lib/cn';

export const THIS_WEEK_ID = 'this-week';
export const THIS_WEEK_TITLE_ID = `${THIS_WEEK_ID}-title`;
export const THIS_WEEK_TITLE = 'This week for you';
export const THIS_WEEK_SUBTITLE = 'From the series you follow';
/** The row link's label: Home's only way to the calendar */
export const THIS_WEEK_LINK = 'Calendar';

/** On a phone the first three; the rest behind "N more this week" */
export const PHONE_SHOWN = 3;

/**
 * The tickets sit on Home's ground: their punched notches show it
 * (`Ticket`'s `--ticket-ground`)
 */
const ON_HOME_GROUND = '[--ticket-ground:var(--home-ground,var(--color-page))]';

/**
 * Desktop: one rail of 400px tickets 16px apart, as Premieres (two and
 * most of a third in the page, the arrows for the rest); 400 keeps a
 * watchlist tag on the date's line, so the tickets keep their ghosts'
 * height. A phone: the tickets stacked 12px apart, full width, as the
 * board draws them.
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
  'max-md:pt-3 max-md:first:pt-0 md:flex md:w-[400px] md:shrink-0 md:snap-start md:*:flex-1';
export const WEEK_ITEM_FOLDED = cn(WEEK_ITEM, 'max-md:hidden');

/** The fold pill under the stack: 12px under the last ticket; the rail's 24 below it */
export const WEEK_FOLD = '-mt-3 flex justify-center pb-6 md:hidden';
