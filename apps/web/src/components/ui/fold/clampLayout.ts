/**
 * `ClampedText`'s rows and its overflow guess, shared with the placeholders
 * and cells that draw its box (`HeroSkeleton`, `heroDescriptionClass`), so
 * they can't drift. Not in the client module: a server component importing
 * from a `'use client'` file gets a client reference, not the value.
 */

/** From the text to the More toggle (24px row) */
export const CLAMP_GAP = 'gap-2';

/** Read more's line: the 13px meta type's 20px row, 8px under the text (`CLAMP_GAP`) */
export const READ_MORE_ROW = 'h-5';

/**
 * The longest text, in characters, that three lines always hold: `base` at
 * every width, `md` from the md breakpoint up when the text runs wider there.
 */
export type ClampFit = Readonly<{ base: number; md?: number }>;

/**
 * Whether a text of `length` may overflow three lines, per breakpoint: the
 * guess `ClampedText` paints its toggle by before it can measure the clamp,
 * and the room a caller holds for that toggle (`heroDescriptionClass`).
 */
export function guessOver(
  length: number,
  { base, md = base }: ClampFit,
): Readonly<{ base: boolean; md: boolean }> {
  return { base: length > base, md: length > md };
}
