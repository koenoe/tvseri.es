import { isUnavailable } from '@/lib/cache/unavailable';

import { getDurationHubTiles } from '@/lib/discover/hub/loaders';
import { SECTION_GLYPHS } from '../sectionGlyphs';
import HubTile from '../tile/HubTile';
import DurationRow, {
  DURATION_TILE_HEIGHT,
  DurationFailed,
} from './DurationRow';

/**
 * The first section under the title, so every door loads eagerly: from lg all
 * five are on the first screen (the long haul's backdrop is desktop's LCP), and
 * a phone fetches the cut-off ones at once anyway (they are within the
 * browser's lazy-load distance).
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
