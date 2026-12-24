/**
 * The row's geometry as CSS variables, shared by Row, RowSkeleton and
 * RowError so a fallback takes exactly the space the loaded row will.
 *
 * - `--row-start` / `--row-end`: the gutters. The first card snaps to
 *   `--row-start` (the page's text edge); the rail bleeds past `--row-end`.
 * - `--row-n` + `--row-peek`: cards fully visible + the share of the next one
 *   cut at the right edge ("5 full + 49% of the 6th" at 1440).
 * - `--row-gap`, `--tile-radius`, `--tile-aspect`.
 * - `--row-tile`: the card width that follows from those, so the peek holds
 *   at every width.
 *
 * The frame is an inline-size container, so `cqw` is the row's own width and
 * the counts follow the space the row gets (full bleed or a column), not the
 * window. Example values: a full row (220 + 24, gutter 112 at 1440), the
 * profile column (160 + 16, 5 + 52%), a phone (140 + 12 at 390), Home's 16:9
 * tile (384 + 24, 3 + 27% at 1440).
 */

import { TILE_SHADOW_DEEP } from '@/components/ui/tile/tileShadow';

export type RowTiles =
  | 'backdrop'
  | 'card'
  | 'picture'
  | 'poster'
  | 'ranked'
  | 'ticket';

/**
 * `page`: a full-bleed row on the page grid. `column`: a row inside a page
 * column (profile main column) that clips at the column's left edge and
 * bleeds to the window's right edge. `flush`: a section inside a column that
 * already has the page gutter at every width (the person page, Stats): its
 * edges are the column's.
 */
export type RowInset = 'column' | 'flush' | 'page';

export const ROW_INSET: Readonly<Record<RowInset, string>> = {
  // the page gutter (`--gutter`); the page: 1280px wide with 32px padding, so 112px at 1440
  // the rail's clip moves 8px out from md, so a hovered first tile's grow isn't cut (Row)
  column: 'row-inset-column',
  flush: 'row-inset-flush',
  page: 'row-inset-page',
};

export const ROW_TILES: Readonly<Record<RowTiles, string>> = {
  backdrop: 'row-tiles-backdrop',
  /**
   * The Discover hub's Go deeper card: one at a time on phones inside both
   * page gutters, 960 + 36% of the next at 1440; between them (768 to 1279)
   * the phone's stacked card at 560px with the next one peeking, because the
   * desktop card squeezes its posters below about 900px. The ghost is the
   * card's height, which the data never changes (the titles truncate, the
   * "why" is held at two lines): on phones it follows the posters, half the
   * card's width plus 132px (295 at 390); 416 stacked at 560; on desktop the
   * left half's 332 until the posters' side is taller (from about 1680):
   * 48 of padding, the captions' 54 and a 2:3 poster a quarter of what the
   * 290px column, the 32 gap, the padding and three 20px gaps leave.
   */
  card: 'row-tiles-card',
  /**
   * New this week's picture tile, one width at a time so its poster, logo and
   * facts keep their sizes: 480 on desktop and 440 from 640 at 16:9; on a
   * phone 3:2, the row less 40px so the next one peeks, at most 340.
   */
  picture: 'row-tiles-picture',
  poster: 'row-tiles-poster',
  /**
   * The numbered row: a tile is the numeral's room and the poster, 290 = 110
   * + 180 at 1024 and up, 18 apart (a 308px pitch); below that numeral and poster scale together
   * with the tile (`RankedTile`), 2 + 45% on phones like the poster rows, 3
   * + 45% from 640. The poster is 62% of the tile (180 of 290), 72% on
   * phones, where it is bigger and covers more of the numeral
   * (`--ranked-poster`). The ghost draws the poster only, at its place
   * (`--tile-ghost-inset`: what the numeral keeps).
   */
  ranked: 'row-tiles-ranked',
  /**
   * Premieres' upright ticket: a 2:3 poster, 184 wide on desktop, 176 from
   * 768 and 168 on phones, over a foot of 76 (72 on phones: `--ticket-foot`).
   * The lead (`--row-lead`) is as high and 16:9 above its foot, or the row less
   * 40px, so the next one peeks.
   */
  ticket: 'row-tiles-ticket',
};

/**
 * The widest card per viewport range (the TMDB loader picks the TMDB size from
 * it).
 */
export const ROW_IMAGE_SIZES: Readonly<Record<RowTiles, string>> = {
  backdrop: '(min-width: 640px) 422px, 80vw',
  card: '(min-width: 768px) 170px, 30vw',
  picture: '(min-width: 1024px) 480px, (min-width: 640px) 440px, 340px',
  /** a phone's poster tile is a fixed 140px */
  poster: '(min-width: 768px) 242px, (min-width: 640px) 207px, 140px',
  /**
   * the poster is 62% of the tile (180 of 290), 72% on phones, where a tile
   * is (100vw - 32px gutter - 2 × 12px gap) / 2.45
   */
  ranked:
    '(min-width: 1024px) 180px, (min-width: 640px) calc((100vw - 80px) * 0.18), calc((100vw - 56px) * 0.294)',
  ticket: '(min-width: 1024px) 184px, (min-width: 768px) 176px, 168px',
};

/**
 * Where a row's placeholder and failed slots sit under its header: where its
 * cards do (the rail's `--row-rail-pt`, `row.css`), so neither moves what is
 * below when the row arrives or fails
 */
export const ROW_SLOTS_RAIL = 'pt-[var(--row-rail-pt,24px)] pb-6';

/**
 * A page's own look for the shared row and tile, as tokens (no fork): set
 * on a wrapper inside the frame, so they win over the tile grid's values.
 * The tokens and their defaults:
 *
 * - `--row-head-h` (none), `--row-head-gap` (20px), `--row-rail-pt` (24px):
 *   the header line's height and gap, and header → cards.
 * - `--row-meta-icon` (13px): the header's subtitle icon.
 * - `--row-arrow-stroke` (1.8), `--row-arrow-ink` (white/80): the arrows.
 *   Home and Discover use stroke 2 (`home`, the hub looks).
 * - `--tile-shadow` (the soft drop shadow), `--tile-focus-offset` (4px): the
 *   poster tile.
 */
export type RowLook = 'home' | 'hub' | 'hubRanked' | 'landing';

const THICK_ARROWS = '[--row-arrow-stroke:2]';

export const HUB_HEAD = 'md:[--row-head-h:44px] md:[--row-head-gap:14px]';

// The track's 6px below the cards
const HUB_LINE = `${THICK_ARROWS} [--row-arrow-ink:#fff] ${HUB_HEAD} md:pb-1.5`;

export const ROW_LOOKS: Readonly<Record<RowLook, string>> = {
  home: THICK_ARROWS,
  /** a hub section: 24 + the track's 4px from the header to the cards */
  hub: `${HUB_LINE} md:[--row-rail-pt:28px]`,
  /**
   * The tile sizes its own (`ranked`); a phone's tile 157 wide (a 113px
   * poster), about 2.3 across with the next cut at the edge (Discover's board)
   */
  hubRanked: `${HUB_LINE} md:[--row-rail-pt:28px] ${TILE_SHADOW_DEEP} @max-[639px]:[--row-tile:157px]`,
  landing: `${THICK_ARROWS} [--row-meta-icon:14px] [--tile-focus-offset:2px] max-md:[--tile-shadow:none]`,
};
