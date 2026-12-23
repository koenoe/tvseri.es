/*
 * The marks the lanes' placeholders carry, for `laneGhostRules` to fit them to
 * what a profile had last. A change here makes the rules a browser has stored
 * miss: raise `LANES_HINT_VERSION` with it.
 */

/** Around the two lanes, each a box of blocks (`data-placeholder`) */
export const GHOST_LANES = { 'data-ghost': 'lanes' } as const;

/** What only a block with something in it has in its head: the count, a link */
export const GHOST_FULL = { 'data-ghost': 'full' } as const;
/** All under the head: an empty block's line in its place */
export const GHOST_BODY = { 'data-ghost': 'body' } as const;
/** A list cut to as many rows as there were */
export const GHOST_ROWS = { 'data-ghost': 'rows' } as const;
/** Show all */
export const GHOST_MORE = { 'data-ghost': 'more' } as const;
/** Catching up's line for the next season */
export const GHOST_NEXT = { 'data-ghost': 'next' } as const;
/** A column of the ledger's chart */
export const GHOST_SEASONS = { 'data-ghost': 'seasons' } as const;
