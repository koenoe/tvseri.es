import { getThemeHubTiles } from '@/lib/discover/hub/loaders';
import { THEME_TILES } from '@/lib/discover/hubTiles';
import { SECTION_GLYPHS } from '../sectionGlyphs';
import HubTile from '../tile/HubTile';
import TileGhost from '../tile/TileGhost';
import { THEME_GRID } from '../tile/tileStyles';

const cellOf = (index: number) =>
  index === 0
    ? 'col-span-2 h-33 md:col-span-1 md:row-span-2 md:h-auto'
    : 'h-43 md:h-auto';

export function ThemeSkeleton() {
  return (
    <div aria-busy className={THEME_GRID} data-placeholder="themes">
      {THEME_TILES.map((entry, index) => (
        <TileGhost
          className={cellOf(index)}
          key={entry.href}
          size={index === 0 ? 'big' : 'small'}
        />
      ))}
    </div>
  );
}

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
