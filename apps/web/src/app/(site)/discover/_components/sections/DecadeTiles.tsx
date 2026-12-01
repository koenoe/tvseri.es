import { SECTION_GLYPHS } from '../../_data/hubTiles';
import { getDecadeLens } from '../../_data/lenses';
import LensTile from '../tile/LensTile';
import DecadeGrid, { DECADE_TILE_HEIGHT, decadeTileSize } from './DecadeGrid';

/** Decade's doors: each decade's landing; Before 1990 opens every decade */
export default async function DecadeTiles() {
  const tiles = await getDecadeLens();
  const cells = tiles.map((tile) => ({
    name: tile.name,
    tile: (
      <LensTile
        calmGlyph={SECTION_GLYPHS.decade}
        className={DECADE_TILE_HEIGHT}
        size={decadeTileSize(tile.name)}
        tile={tile}
      />
    ),
  }));
  return <DecadeGrid cells={cells} />;
}
