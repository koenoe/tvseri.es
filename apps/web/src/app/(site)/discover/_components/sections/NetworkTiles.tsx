import { SECTION_GLYPHS } from '../../_data/hubTiles';
import { getNetworkLens } from '../../_data/lenses';
import LensTile from '../tile/LensTile';
import NetworkGrid, { NETWORK_TILE_HEIGHT, NetworkLogo } from './NetworkGrid';

/** The network tiles (counts and wordmarks from the API, `getNetworkLens`) */
export default async function NetworkTiles() {
  const tiles = await getNetworkLens();
  const desktop = tiles.map((tile) => (
    <LensTile
      calmGlyph={SECTION_GLYPHS.network}
      className={NETWORK_TILE_HEIGHT}
      deck="short"
      key={tile.href}
      size="compact"
      tile={tile}
    />
  ));
  // the last tile is "All networks": the section's pill on a phone
  const logos = tiles
    .slice(0, -1)
    .map((tile) => <NetworkLogo key={tile.href} tile={tile} />);
  return <NetworkGrid logos={logos} tiles={desktop} />;
}
