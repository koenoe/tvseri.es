import cn from '@/lib/cn';

/**
 * A hub tile's three sizes on desktop: `big` (a section's lead tile:
 * 2020s, Dystopia, United Kingdom), `small` (the mosaic's others) and
 * `compact` (a row of narrower tiles: Duration, Network, the country and
 * language rows). Phones draw every tile in one small look, the lead tile's
 * name a step up.
 */
export type HubTileSize = 'big' | 'compact' | 'small';

/** Theme's grid: phones the first tile full width then two by two; desktop the big tile and four (592 · 296 · 296 × 252 · 252) */
export const THEME_GRID =
  'grid grid-cols-2 gap-2.5 md:grid-cols-[2fr_1fr_1fr] md:grid-rows-[252px_252px] md:gap-4';

/** A hub tile's box: radius 14 (12 on phones); its height comes from where it sits */
export const hubTileStyles = ({ calm }: Readonly<{ calm: boolean }>) =>
  cn(
    'group/tile relative block overflow-hidden rounded-12 bg-[#232a2b] text-left text-white md:rounded-14',
    calm && 'bg-white/4',
  );

/** Where a tile's name and line sit, per size (`HubTileBody`, its ghost): phones one look for every size */
const CAPTION: Readonly<Record<HubTileSize, string>> = {
  // name and meta line read as one block: the same 6px on every size
  big: 'md:right-8 md:bottom-7.5 md:left-8 md:gap-1.5',
  compact: 'md:right-4 md:bottom-3.5 md:left-4 md:gap-1.5',
  small: 'md:right-5.5 md:bottom-5 md:left-5.5 md:gap-1.5',
};

export const tileCaption = (size: HubTileSize) =>
  cn('absolute right-3 bottom-2.5 left-3 flex flex-col gap-1', CAPTION[size]);
