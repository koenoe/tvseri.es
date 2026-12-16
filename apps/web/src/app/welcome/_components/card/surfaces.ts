import type { CSSProperties } from 'react';

/**
 * What the focus card's words sit on, so they read at 4.5:1 over the
 * brightest still (`surfaces.test.ts` composites them over white). The page
 * colour is readable under white/60 (the API's `groundColor` rule), but the
 * still under the words isn't: a white sky under the meta line was about 2:1.
 */

/** Share of the page colour in the scrim's colour (the rest is black), as the episode modal's dim */
export const TEXT_SCRIM_PAGE_SHARE = 60;
/** The scrim's opacity under the words */
export const TEXT_SCRIM_ALPHA = 90;

/** The scrim's colour, on the words' column (`TEXT_SCRIM`) */
export const TEXT_SCRIM_STYLE = {
  '--text-scrim': `color-mix(in srgb, color-mix(in srgb, var(--color-page) ${TEXT_SCRIM_PAGE_SHARE}%, black) ${TEXT_SCRIM_ALPHA}%, transparent)`,
} as CSSProperties;

/**
 * A scrim behind the words' column, its own box at full strength and a soft
 * edge past it (the shadow's spread equals its blur, so it meets the box at
 * full strength: no seam). From md the column is a block over a wide still,
 * where a 64px edge read as a dark box: the edge fades over twice that.
 * `isolate` keeps it above the still and under the words.
 */
export const TEXT_SCRIM =
  'isolate before:pointer-events-none before:absolute before:inset-0 before:-z-1 before:bg-(--text-scrim) before:shadow-[0_0_64px_64px_var(--text-scrim)] md:before:shadow-[0_0_128px_128px_var(--text-scrim)]';

/**
 * The card's pickers (an episode, a season): dark enough on their own that
 * a white/60 note reads over a white still
 */
export const PICKER_PANEL =
  'flex w-full flex-col gap-4 rounded-16 bg-ground-deep/80 p-5 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.14)] backdrop-blur-md';
