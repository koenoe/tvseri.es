/**
 * A phone's sideways row (Duration, Decade): the tiles snap one by one and
 * the next is cut at the screen's edge (NN/g: a half-shown item is the
 * strongest cue to swipe). It bleeds past the gutter on its open side, and
 * keeps 4px round the tiles so a focus ring isn't clipped.
 */
export const SNAP_ROW =
  'flex snap-x snap-mandatory gap-2.5 overflow-x-auto overscroll-x-contain scrollbar-none -my-1 py-1';

/** Bleeds to the screen's right edge; the row starts at the column's left */
export const SNAP_ROW_RIGHT = '-ml-1 scroll-pl-1 pl-1 -mr-gutter pr-gutter';

/** Bleeds to the screen's left edge, opening at the right (Decade opens at now) */
export const SNAP_ROW_LEFT = '-mr-1 scroll-pr-1 pr-1 -ml-gutter pl-gutter';
