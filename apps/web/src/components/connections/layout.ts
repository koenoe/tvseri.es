/**
 * A group heading's note (the extension's line): one 20px line, a 14px
 * icon before its words, so it never moves as it fills in
 */
const GROUP_NOTE_CLASS =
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

/** The webhook URL's field (`UrlField`): a pill around its 32px pills (16 + 8) */
export const URL_FIELD_CLASS =
  'flex h-12 items-center gap-2 rounded-full bg-black/32 pr-2 pl-4 text-body-sm text-white/60';

/** A field's ring on a neutral card (the URL, the link code) */
export const FIELD_RING_CLASS =
  'shadow-[inset_0_0_0_1px_rgb(255_255_255/0.08)]';

export const OPTION_TITLE_CLASS = 'text-body-sm font-semibold';
export const OPTION_LINE_CLASS =
  'text-meta text-pretty text-white/60 tabular-nums';
export const SWITCH_BOX_CLASS = 'relative h-6.5 w-11 shrink-0 rounded-full';
export const SEGMENTED_CLASS =
  'gap-0.5 rounded-10 bg-black/28 p-0.75 md:self-start';
export const SEGMENT_CLASS =
  'h-7.5 rounded-[7px] aria-pressed:before:bg-white/16';
