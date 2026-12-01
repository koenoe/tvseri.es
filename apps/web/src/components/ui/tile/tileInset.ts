/**
 * How far a caption sits from its tile's edge: one scale for text on a
 * picture (hub tiles, genre tiles) and for the logo that stands in for it
 * (`titleArt`'s foot), so the same size of tile insets the same way
 * everywhere.
 *
 * - **compact**: Duration, Network, the country rows; a row tile's logo
 * - **small**: the mosaic's other tiles; a card's logo
 * - **big**: a section's lead tile; a feature's logo
 *
 * Text takes the same 12px at the sides on a phone and 16 / 20 / 32 from md;
 * its bottom is 2px tighter than its sides (10 on a phone), which reads level
 * for a line of text, whose box carries air under the letters. A logo's box
 * has none, so its bottom equals its sides, and on a phone it steps up with
 * the size (12 / 16 / 20), as it always has.
 *
 * Whole class strings, because Tailwind reads them from source:
 * - `caption`: absolutely placed text (its parent is `relative`)
 * - `pad`: the same insets as padding, for a tile that lays its text out
 * - `logo`: the offsets of a logo foot
 */
export type TileInsetSize = 'big' | 'compact' | 'small';

export const TILE_INSET: Readonly<
  Record<
    TileInsetSize,
    Readonly<{ caption: string; logo: string; pad: string }>
  >
> = {
  big: {
    caption: 'right-3 bottom-2.5 left-3 md:right-8 md:bottom-7.5 md:left-8',
    logo: 'right-5 bottom-5 left-5 md:right-8 md:bottom-8 md:left-8',
    pad: 'px-3 py-2.5 md:px-8 md:py-7.5',
  },
  compact: {
    caption: 'right-3 bottom-2.5 left-3 md:right-4 md:bottom-3.5 md:left-4',
    logo: 'right-3 bottom-3 left-3 md:right-4 md:bottom-4 md:left-4',
    pad: 'px-3 py-2.5 md:px-4 md:py-3.5',
  },
  small: {
    caption: 'right-3 bottom-2.5 left-3 md:right-5 md:bottom-4.5 md:left-5',
    logo: 'right-4 bottom-4 left-4 md:right-5 md:bottom-5 md:left-5',
    pad: 'px-3 py-2.5 md:px-5 md:py-4.5',
  },
};
