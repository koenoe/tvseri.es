/**
 * The page dots' sizes and boxes, shared by `PageDots`, its maths
 * (`dotWindow`) and the placeholders that draw the dots (a plain module:
 * placeholders render on the server). Apple-tight: 8px dots 8px apart, the
 * current one a 24 × 8 pill. The classes and the px below must agree.
 */

/** A drawn dot (`size-2`) */
export const DOT_PX = 8;

/** Between two dots (`gap-2`) */
export const GAP_PX = 8;

/** The current one (`w-6`) */
export const PILL_PX = 24;

/** The row's padding either side of the dots (`px-3`): part of its target */
export const ROW_PAD_PX = 12;

/**
 * The row: one target, 44px tall (WCAG 2.5.8 and Apple's 44pt), the dots
 * centred in it; its focus ring hugs the dots (2px out from their 8px line)
 */
export const DOTS_ROW =
  'relative flex h-11 items-center rounded-full px-3 focus-visible:outline-offset-[-10px]';

export const DOTS_STRIP = 'flex shrink-0 items-center gap-2';

export const DOT_BOX = 'block size-2 rounded-full';

export const PILL_BOX = 'relative block h-2 w-6 overflow-hidden rounded-full';

/** Marks the row, so a gesture around it (the spotlight's swipe) leaves its scrub alone */
export const PAGE_DOTS_ATTRIBUTE = 'data-page-dots';
