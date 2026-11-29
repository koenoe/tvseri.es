/**
 * `ClampedText`'s rows, shared with the placeholders that draw its box
 * (`HeroSkeleton`), so the two can't drift. Not in the client module: a
 * server component importing a string from a `'use client'` file gets a
 * client reference, not the string.
 */

/** From the text to the More toggle (24px row) */
export const CLAMP_GAP = 'gap-2';

/** Read more's line: the 13px meta type's 20px row, 8px under the text (`CLAMP_GAP`) */
export const READ_MORE_ROW = 'h-5';
