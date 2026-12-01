import { TILE_INSET, type TileInsetSize } from '@/components/ui/tile/tileInset';
import cn from '@/lib/cn';

/**
 * A hub tile's three sizes on desktop: `big` (a section's lead tile:
 * 2020s, Dystopia, United Kingdom), `small` (the mosaic's others) and
 * `compact` (a row of narrower tiles: Duration, Network, the country and
 * language rows). Phones draw every tile in one small look, the lead tile's
 * name a step up.
 */
export type HubTileSize = TileInsetSize;

/** Theme's grid: phones the first tile full width then two by two; desktop the big tile and four (592 · 296 · 296 × 252 · 252) */
export const THEME_GRID =
  'grid grid-cols-2 gap-2.5 md:grid-cols-[2fr_1fr_1fr] md:grid-rows-[252px_252px] md:gap-4';

/** A hub tile's box: radius 14 (12 on phones); its height comes from where it sits */
export const hubTileStyles = ({ calm }: Readonly<{ calm: boolean }>) =>
  cn(
    'group/tile relative block overflow-hidden rounded-12 bg-[#232a2b] text-left text-white md:rounded-14',
    calm && 'bg-white/4',
  );

/**
 * Where a tile's name and line sit (`HubTileBody`, its ghost): the shared
 * tile inset scale per size, the name and its line 6px apart on every size
 * from md (4 on a phone)
 */
export const tileCaption = (size: HubTileSize) =>
  cn('absolute flex flex-col gap-1 md:gap-1.5', TILE_INSET[size].caption);
