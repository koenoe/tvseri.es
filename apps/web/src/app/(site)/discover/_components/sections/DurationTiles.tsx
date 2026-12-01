import { isUnavailable } from '@/lib/cache/unavailable';

import { LENS_GLYPHS } from '../../_data/hubTiles';
import { getDurationLens } from '../../_data/lenses';
import LensTile from '../tile/LensTile';
import DurationRow, {
  DURATION_TILE_HEIGHT,
  DurationFailed,
} from './DurationRow';

/**
 * Duration's doors, from the API's five lists (`getDurationLens`): each
 * opens its landing. The first section under the title, so its art loads
 * eagerly.
 */
export default async function DurationTiles() {
  const tiles = await getDurationLens();
  if (isUnavailable(tiles)) {
    return <DurationFailed />;
  }
  const cells = tiles.map((tile) => ({
    bucket: tile.bucket,
    tile: (
      <LensTile
        calmGlyph={LENS_GLYPHS.duration}
        className={DURATION_TILE_HEIGHT}
        loading="eager"
        size="compact"
        tile={tile}
      />
    ),
  }));
  return <DurationRow cells={cells} />;
}
