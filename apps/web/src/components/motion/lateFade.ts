/**
 * Reduced motion keeps the marks' fade: a fade travels nowhere (globals.css).
 */

/**
 * A mark drawn after the first paint fades in instead of popping. It runs when
 * the element is inserted (`@starting-style`), so put it on an element that
 * mounts with the mark, never on one that is there from the first paint.
 */
export const LATE_FADE = 'transition-opacity duration-150 starting:opacity-0';

/**
 * Two layers in one place that swap (a marking control's states): the one
 * leaving fades out and only then becomes hidden, the one arriving is
 * visible at once and fades in.
 */
export const CROSSFADE = 'transition-[opacity,visibility] duration-150';
