/**
 * The two curves the app moves on (transform and opacity only). Something
 * entering or leaving the screen eases out (`EASE_OUT`): it starts at full
 * speed, so it answers the press at once, and settles slowly. Something
 * moving from one place on screen to another takes the sheet curve
 * (`SHEET_EASE`). CSS has both as tokens: `--ease-out` (`ease-out`, and
 * every transition's default) and `--ease-sheet` (`ease-sheet`).
 */

/** In and out: dialogs, menus, fades, swaps, rises */
export const EASE_OUT = [0.23, 1, 0.32, 1] as const;

/** One curve for sheets, popovers, the header pill and the pending ring, so they move alike */
export const SHEET_EASE = [0.32, 0.72, 0, 1] as const;

/** A curve as CSS and Web Animations take it */
const cssCurve = (curve: Readonly<[number, number, number, number]>) =>
  `cubic-bezier(${curve.join(', ')})`;

/** `EASE_OUT` for Web Animations (`element.animate`) */
export const EASE_OUT_CSS = cssCurve(EASE_OUT);

/** `SHEET_EASE` for Web Animations and inline transitions */
export const SHEET_EASE_CSS = cssCurve(SHEET_EASE);
