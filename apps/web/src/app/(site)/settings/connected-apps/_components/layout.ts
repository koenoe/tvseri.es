/**
 * Connected apps' layout classes, shared by the rows' client parts and their
 * placeholders (server-rendered, which can't read values from a client
 * module). The spacing is the boards' (Connected apps · motion, "Spacing").
 */

/** One kind of connection: its heading, then its list, 16px apart */
export const APP_GROUP_CLASS = 'flex flex-col gap-4';

/** A group's heading line: the title, and on its right how these connect */
export const APP_GROUP_HEAD_CLASS =
  'flex items-end justify-between gap-4 max-md:flex-col max-md:items-start max-md:gap-1';
export const APP_GROUP_TITLE_CLASS = 'text-title-3';
export const APP_GROUP_NOTE_CLASS = 'text-meta text-white/60';

/**
 * The inset list: one rounded box per group, its rows edge to edge with
 * 1px dividers (as the extension's popup list). It clips the open row's
 * tint to its corners.
 */
export const APP_LIST_CLASS =
  'flex flex-col overflow-hidden rounded-20 bg-white/3.5 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.07)]';

/**
 * One app in the list: its row and its body, the tint and the first
 * sync's ring behind and round them. Every row after the first draws the
 * divider above it.
 */
export const APP_ITEM_CLASS =
  'relative isolate flex flex-col not-first:shadow-[inset_0_1px_0_rgb(255_255_255/0.07)]';

/**
 * The row: tile, name and status, the right side, the toggle. 84px at
 * least (72 on a phone), so a status that loads into it moves nothing.
 */
export const APP_ROW_CLASS =
  'relative flex min-h-21 items-center gap-5 px-6 py-4.5 max-md:min-h-18 max-md:gap-3.5 max-md:p-4';

/** The name over its status line, taking the row's spare width */
export const APP_ROW_TEXT_CLASS = 'flex min-w-0 flex-1 flex-col gap-1';
export const APP_ROW_NAME_CLASS = 'text-body leading-6 font-semibold';

/** The right side: 24px clear of the text (gap + 4), 16px between its parts */
export const APP_ROW_TRAIL_CLASS = 'flex shrink-0 items-center gap-4 pl-1';

/**
 * The right side's facts and next step: none on a phone, where the app
 * that needs the viewer opens itself instead
 */
export const APP_ROW_INFO_CLASS = 'flex items-center gap-4 max-md:hidden';

/**
 * The row's Open / Hide toggle (`AppToggle`), 32px with 14px sides; on a
 * phone the chevron alone in a 40px circle, its words left to its name
 */
export const APP_TOGGLE_CLASS =
  'h-8 gap-1.5 px-3.5 [&>svg]:size-[13px] max-md:size-10 max-md:bg-transparent max-md:px-0 max-md:[&>span]:hidden';

/**
 * The live toggle's reach: its press covers the whole row (`AppRow` is its
 * containing block), still one button for a keyboard or a screen reader.
 * Never on the placeholder's toggle face. No press scale (`none`, not 1:
 * any scale makes the button the reach's containing block, shrinking it
 * under the pointer mid-press, so the release misses). A row action sits
 * above the reach as its own button (`relative`).
 */
export const APP_TOGGLE_REACH_CLASS =
  'after:absolute after:inset-0 active:scale-none';

/**
 * A stack spaced as the open row's body spaces its parts (20px): a body
 * stage that swaps in (`ServicePanel`), the live activity's panel and list
 */
export const BODY_STACK_CLASS = 'flex flex-col gap-5';

/**
 * A part that folds in and out of the body draws the body's gap itself and
 * takes the parent's back, so nothing jumps when it has gone: above it
 * (`PART_FOLD_ABOVE` + `PART_GAP_ABOVE`) or below it
 */
export const PART_FOLD_ABOVE = '-mt-5';
export const PART_GAP_ABOVE = 'pt-5';
export const PART_FOLD_BELOW = '-mb-5';
export const PART_GAP_BELOW = 'pb-5';

/** The open row's body (`AppBody`), under the row's text */
export const APP_BODY_CLASS = `${BODY_STACK_CLASS} px-6 pt-2 pb-7 max-md:px-4 max-md:pb-6`;

/** The webhook URL's field (`UrlField`): a pill around its 32px pills (16 + 8) */
export const URL_FIELD_CLASS =
  'flex h-12 items-center gap-2 rounded-full bg-black/32 pr-2 pl-5 text-body-sm text-white/60';

/** A field's ring on a neutral card (the URL, the link code) */
export const FIELD_RING_CLASS =
  'shadow-[inset_0_0_0_1px_rgb(255_255_255/0.08)]';

/** Pause scrobbling and Whose plays count (`PlexOptions`) */
export const OPTIONS_CLASS = 'flex flex-col gap-4 border-white/7 border-y py-4';
export const OPTION_ROW_CLASS =
  'flex items-center gap-6 max-md:flex-wrap max-md:gap-y-3';
export const OPTION_TEXT_CLASS =
  'flex min-w-0 flex-1 flex-col gap-2 max-md:basis-[calc(100%-64px)]';
export const OPTION_TITLE_CLASS = 'text-body-sm font-semibold';
export const OPTION_LINE_CLASS =
  'text-meta text-pretty text-white/60 tabular-nums';
/** The pause switch's box (`Switch`) */
export const SWITCH_BOX_CLASS = 'relative h-6.5 w-11 shrink-0 rounded-full';
export const SEGMENTED_CLASS =
  'gap-0.5 rounded-10 bg-black/28 p-0.75 md:self-start';
export const SEGMENT_CLASS =
  'h-7.5 rounded-[7px] aria-pressed:before:bg-white/16';

/** The pause row's description: the same for everyone */
export const PAUSE_LINE =
  'While paused, plays aren’t marked. Handy when someone else watches on your account.';

/** The week's bars: tallest bar per breakpoint, in px */
export const WEEK_BAR_MAX = { desktop: 56, phone: 40 } as const;

/**
 * The seven days' row (`WeekBars`): bottom right of the card; on a phone,
 * under the meta row and spread across the card's width. There it is a
 * size container, so a day can reach half the gap to its neighbour.
 */
export const WEEK_CLASS =
  'flex shrink-0 items-end max-md:w-full max-md:justify-between max-md:[container-type:inline-size]';

/**
 * A phone's day target, reaching half the gap each side: the row's width
 * less seven 28px days, over six gaps, halved. Neighbours touch and never
 * overlap at any width (the gaps run from a few px to about 11 at 375).
 */
export const WEEK_DAY_REACH_CLASS =
  'max-md:after:absolute max-md:after:inset-y-0 max-md:after:-inset-x-[calc((100cqw-196px)/12)]';

/**
 * One day: the bar's column plus its letter. The button is the column's
 * full height (82px, 66px on a phone) and the gap's width, so the hit area
 * is bigger than the 22px bar.
 */
export const WEEK_DAY_CLASS =
  'flex h-20.5 w-8 flex-col items-center justify-end gap-1.5 max-md:h-16.5 max-md:w-7';

/** A bar's box; its height comes from `--bar` (`--bar-sm` on a phone) */
export const WEEK_BAR_CLASS = 'block w-5.5 rounded-4';

/** The weekday's letter under its bar */
export const WEEK_LETTER_CLASS = 'text-overline leading-5';
