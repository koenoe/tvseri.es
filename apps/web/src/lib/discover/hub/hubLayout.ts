import type { DurationBucket } from '@tvseri.es/schemas';

import { countLine } from '@/lib/discover/hubTileModel';
import { GENRE_TILES } from '@/lib/discover/hubTiles';

import {
  GENRE_MASONRY,
  type MasonryItem,
  type MasonryRows,
  packMasonry,
} from './masonry';

/**
 * The hub's shapes as numbers and words, for the web's sections and the
 * App API alike. The web keeps its Tailwind classes (static, so the build
 * sees them); `sections/hubLayout.test.ts` (beside the web's sections) pins them to these.
 */

/** Duration's one length that isn't a length: ended series, set apart */
export const DURATION_ENDED: DurationBucket = 'complete-stories';

/**
 * Each door's width: below lg fixed (px), so the next is cut at the edge;
 * from lg its share of the row (`grow`), a longer watch a wider door; the
 * ended series a fixed 208 there
 */
export const DURATION_CELLS: Readonly<
  Record<DurationBucket, Readonly<{ width: number; grow: number | null }>>
> = {
  'complete-stories': { grow: null, width: 156 },
  'long-haul': { grow: 3.7, width: 224 },
  'one-season': { grow: 2.9, width: 184 },
  'one-weekend': { grow: 2.4, width: 160 },
  'under-6-hours': { grow: 2, width: 140 },
};

/** Decade's newest door: wider on a phone, the tall third column from md */
export const DECADE_NEWEST = '2020s';

/** A phone's ruler, where each decade starts */
export const DECADE_ERAS: Readonly<Record<string, string>> = {
  '1990s': '1990',
  '2000s': '2000',
  '2010s': '2010',
  '2020s': '2020',
  'Before 1990': '1989 and older',
};

/** A phone's decade door (px): the newest wider */
export const decadeWidth = (name: string): number =>
  name === DECADE_NEWEST ? 220 : 150;

/** The md+ axis over the grid's three columns */
export const DECADE_AXIS = ['Before 2000', '2000 to 2019', '2020 to now'];

/** At the phone ruler's far end */
export const DECADE_NOW = 'now';

/**
 * The genres' two packings (`GENRE_MASONRY`): without counts every genre
 * weighs the same, so the rows are the loaded rows' count
 */
export function genreMasonry(
  counts: Readonly<Record<string, number>> | null,
): Readonly<{
  items: ReadonlyArray<MasonryItem>;
  desktop: MasonryRows;
  phone: MasonryRows;
}> {
  const items = GENRE_TILES.map((genre) => {
    const count = counts?.[genre.slug];
    return {
      key: genre.slug,
      label: genre.name,
      meta: countLine(count),
      value: counts ? (count ?? 0) : 1,
    };
  });
  return {
    desktop: packMasonry(items, GENRE_MASONRY.desktop).rows,
    items,
    phone: packMasonry(items, GENRE_MASONRY.phone).rows,
  };
}
