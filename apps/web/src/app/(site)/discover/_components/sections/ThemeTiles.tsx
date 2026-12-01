import { SECTION_GLYPHS, THEME_TILES } from '../../_data/hubTiles';
import { getThemeHubTiles } from '../../_data/loaders';
import HubTile from '../tile/HubTile';
import TileGhost from '../tile/TileGhost';
import { THEME_GRID } from '../tile/tileStyles';

/** The lead tile: a phone's whole row at 132, desktop's tall left cell; the others 172 on a phone */
const cellOf = (index: number) =>
  index === 0
    ? 'col-span-2 h-33 md:col-span-1 md:row-span-2 md:h-auto'
    : 'h-43 md:h-auto';

/** Theme while its counts load */
export function ThemeSkeleton() {
  return (
    <div aria-busy className={THEME_GRID} data-placeholder="themes">
      {THEME_TILES.map((entry, index) => (
        <TileGhost
          className={cellOf(index)}
          key={entry.href}
          look="loading"
          size={index === 0 ? 'big' : 'small'}
        />
      ))}
    </div>
  );
}

/** Themes from TMDB's keywords: the big tile and four (a phone: one across, then two by two) */
export default async function ThemeTiles() {
  const tiles = await getThemeHubTiles();
  return (
    <div className={THEME_GRID}>
      {tiles.map((tile, index) => (
        <HubTile
          calmGlyph={SECTION_GLYPHS.theme}
          className={cellOf(index)}
          key={tile.href}
          size={index === 0 ? 'big' : 'small'}
          tile={tile}
        />
      ))}
    </div>
  );
}
