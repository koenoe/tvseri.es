import type { CSSProperties } from 'react';

import { CAPTION_STACK_GAP } from '@/components/ui/tile/caption/captionStyles';

/**
 * What every poster grid with a title and a meta line under each poster shares
 * (the Library's shelves, a Discover landing's all-shows list). A grid adds its
 * own columns.
 */
export const GRID_GAP = 'gap-x-3 gap-y-5 md:gap-x-4 md:gap-y-7';

/** One cell: skipped until near (`content-visibility`), sized like a tile */
export const GRID_CELL =
  'min-w-0 [contain-intrinsic-size:auto_300px] [content-visibility:auto]';

/** The tile: the hover group of the poster's lift and the corner overlays */
export const GRID_TILE = 'group/lt relative flex min-w-0 flex-col';

export const GRID_TILE_LINK = `flex min-w-0 flex-col ${CAPTION_STACK_GAP} rounded-10 focus-visible:outline-offset-4`;

export const EAGER = 10;

/** A tile's poster (the deep shadow is `TILE_SHADOW_DEEP`) */
export const POSTER_VARS = { '--tile-radius': '10px' } as CSSProperties;
