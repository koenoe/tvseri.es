/**
 * Paused's layout, shared with its placeholder (a server placeholder can't
 * read values from the client lane's module).
 */

/** The lane's line under its header */
export const PAUSED_QUESTION = 'Not watched in over 3 months. Still watching?';
export const PAUSED_QUESTION_CLASS =
  '-mt-1 mb-1 px-0.5 text-caption text-white/60';

/**
 * The rows' list is the container the rows read their width from: a row
 * stacks its lines (title, meta, the buttons, Snooze's note) below 544px
 * and puts the buttons beside the title from there (the lane is about
 * 416px wide on a laptop, 700px on a tablet, 300px on a phone).
 */
export const PAUSED_ROWS = '@container';

/**
 * One row: the poster beside the title, the meta line, Snooze and Stop
 * watching, and Snooze's note under them; from 544px the buttons sit
 * beside the title and the note beside the meta line, under Snooze
 */
export const PAUSED_ROW =
  'grid grid-cols-[40px_minmax(0,1fr)] items-center gap-x-4 gap-y-2 rounded-12 bg-white/4 py-2.5 pr-2.5 pl-3.5 [&>:first-child]:row-span-3 [&>:first-child]:self-start @min-[544px]:grid-cols-[40px_minmax(0,1fr)_auto] @min-[544px]:[&>:first-child]:row-span-2 @min-[544px]:[&>:first-child]:self-center';
export const PAUSED_POSTER = 'aspect-2/3 w-10 rounded-6';
export const PAUSED_TITLE =
  'col-start-2 row-start-1 min-w-0 truncate text-body-sm font-semibold';
/** One line, the day drops whole; beside the buttons, the row height (35px) */
export const PAUSED_META =
  'col-start-2 row-start-2 flex min-w-0 items-start @min-[544px]:min-h-[35px]';
/**
 * Stacked, the buttons wrap when the row is too narrow for both (a 360px
 * phone with a scrollbar leaves the column ~180px; they need ~192px):
 * Stop watching goes under Snooze, never past the row's edge
 */
export const PAUSED_ACTIONS =
  'col-start-2 row-start-3 flex min-h-7 shrink-0 flex-wrap items-center gap-1.5 @min-[544px]:col-start-3 @min-[544px]:row-start-1 @min-[544px]:h-6 @min-[544px]:min-h-0 @min-[544px]:flex-nowrap';

/** What Snooze does, the small line under it */
export const PAUSED_SNOOZE_NOTE = 'Back in 3 months';
export const PAUSED_NOTE =
  'col-start-2 row-start-4 -mt-1 flex h-[22px] items-center whitespace-nowrap px-0.5 text-meta text-white/60 @min-[544px]:col-start-3 @min-[544px]:row-start-2 @min-[544px]:mt-0 @min-[544px]:self-start';
