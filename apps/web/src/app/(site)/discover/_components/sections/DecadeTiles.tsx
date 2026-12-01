import { SECTION_GLYPHS } from '../../_data/hubTiles';
import { getDecadeHubTiles } from '../../_data/loaders';
import HubTile from '../tile/HubTile';
import DecadeGrid, { DECADE_TILE_HEIGHT, decadeTileSize } from './DecadeGrid';

/** Decade's doors: each decade's landing; Before 1990 opens every decade */
export default async function DecadeTiles() {
  const tiles = await getDecadeHubTiles();
  const cells = tiles.map((tile) => ({
    name: tile.name,
    tile: (
      <HubTile
        calmGlyph={SECTION_GLYPHS.decade}
        className={DECADE_TILE_HEIGHT}
        size={decadeTileSize(tile.name)}
        tile={tile}
      />
    ),
  }));
  return <DecadeGrid cells={cells} />;
}
