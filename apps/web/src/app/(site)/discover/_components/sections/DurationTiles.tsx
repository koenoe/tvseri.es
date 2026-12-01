import { isUnavailable } from '@/lib/cache/unavailable';

import { SECTION_GLYPHS } from '../../_data/hubTiles';
import { getDurationHubTiles } from '../../_data/loaders';
import HubTile from '../tile/HubTile';
import DurationRow, {
  DURATION_TILE_HEIGHT,
  DurationFailed,
} from './DurationRow';

/**
 * Duration's doors, from the API's five lists (`getDurationHubTiles`): each
 * opens its landing. The first section under the title, so every door loads
 * eagerly: from lg all five are on the first screen (the long haul's
 * backdrop is desktop's LCP), and a phone fetches the cut-off ones at once
 * anyway (they are within the browser's lazy-load distance).
 */
export default async function DurationTiles() {
  const tiles = await getDurationHubTiles();
  if (isUnavailable(tiles)) {
    return <DurationFailed />;
  }
  const cells = tiles.map((tile) => ({
    bucket: tile.bucket,
    tile: (
      <HubTile
        calmGlyph={SECTION_GLYPHS.duration}
        className={DURATION_TILE_HEIGHT}
        // the doors are phone-tall until lg: so is their fan
        deck="fromLg"
        loading="eager"
        size="compact"
        tile={tile}
      />
    ),
  }));
  return <DurationRow cells={cells} />;
}
