/**
 * A group heading's note (the extension's line, Plex Pass): one 20px line,
 * a 14px icon before its words, so it never moves as it fills in
 */
export const GROUP_NOTE_CLASS =
  'flex h-5 min-w-0 items-center gap-2 whitespace-nowrap text-meta text-white/60';

/**
 * The extension's note: below `sm` its answer ("Not installed · Add to
 * Chrome") doesn't fit beside "Chrome extension", so it always takes a second
 * 20px line there (`EXTENSION_NOTE_TEXT`), whatever the answer: the note's
 * height never changes as it fills in. The icon keeps to the first line.
 */
export const EXTENSION_NOTE_CLASS = `${GROUP_NOTE_CLASS} max-sm:h-10 max-sm:items-start`;
/** The note's words: one line from `sm`, two below it (each its own row) */
export const EXTENSION_NOTE_TEXT = 'min-w-0 max-sm:flex max-sm:flex-col';
/** The ` · ` between the name and the answer, on the one-line note only */
export const EXTENSION_NOTE_DOT = 'max-sm:hidden';
/** The icon's 20px row, so it sits on the first line */
export const EXTENSION_NOTE_ICON = 'flex h-5 shrink-0 items-center';

/** A group's cards, 16px apart (`AppGroup`, `ServicesSkeleton`) */
export const APP_CARDS_CLASS = 'flex flex-col gap-4';

/**
 * The Plex card's layout classes, shared by its client parts and the
 * placeholder (`PlexSkeleton`), which can't read values from a client module.
 */

export const APP_TOGGLE_CLASS =
  'h-8 gap-1.5 px-3 max-md:col-start-3 max-md:row-start-2 max-md:self-start [&>svg]:size-[13px]';

/**
 * The live toggle's reach: its press covers the whole header row
 * (`AppHeader` is its containing block), still one button for a keyboard
 * or a screen reader. Never on the placeholder's toggle face. No press
 * scale (`none`, not 1: any scale makes the button the reach's containing
 * block, shrinking it under the pointer mid-press, so the release misses).
 */
export const APP_TOGGLE_REACH_CLASS =
  'after:absolute after:inset-0 active:scale-none';

/**
 * A stack spaced as the open card's body spaces its parts: a body stage
 * that swaps in (`ServicePanel`), the live activity's panel and list
 */
export const BODY_STACK_CLASS = 'flex flex-col gap-4';

export const APP_BODY_CLASS = `${BODY_STACK_CLASS} px-6 pb-6`;

/** The webhook URL's field (`UrlField`): a pill around its 32px pills (16 + 8) */
export const URL_FIELD_CLASS =
  'flex h-12 items-center gap-2 rounded-full bg-black/32 pr-2 pl-4 text-body-sm text-white/60';

/** A field's ring on a neutral card (the URL, the link code) */
export const FIELD_RING_CLASS =
  'shadow-[inset_0_0_0_1px_rgb(255_255_255/0.08)]';

export const OPTIONS_CLASS = 'flex flex-col gap-4 border-white/7 border-y py-4';
export const OPTION_ROW_CLASS =
  'flex items-center gap-4 max-md:flex-wrap max-md:gap-y-3';
export const OPTION_TEXT_CLASS =
  'flex min-w-0 flex-1 flex-col gap-2 max-md:basis-[calc(100%-64px)]';
export const OPTION_TITLE_CLASS = 'text-body-sm font-semibold';
export const OPTION_LINE_CLASS =
  'text-meta text-pretty text-white/60 tabular-nums';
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
 * On a phone it is a size container, so a day can reach half the gap to its
 * neighbour.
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

export const WEEK_LETTER_CLASS = 'text-overline leading-5';
