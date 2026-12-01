import { isUnavailable } from '@/lib/cache/unavailable';

import { SECTION_GLYPHS } from '../../_data/hubTiles';
import { getDurationLens } from '../../_data/lenses';
import LensTile from '../tile/LensTile';
import DurationRow, {
  DURATION_TILE_HEIGHT,
  DurationFailed,
} from './DurationRow';

/**
 * Duration's doors, from the API's five lists (`getDurationLens`): each
 * opens its landing. The first section under the title: the doors a phone
 * shows first load eagerly.
 */
export default async function DurationTiles() {
  const tiles = await getDurationLens();
  if (isUnavailable(tiles)) {
    return <DurationFailed />;
  }
  const cells = tiles.map((tile, index) => ({
    bucket: tile.bucket,
    tile: (
      <LensTile
        calmGlyph={SECTION_GLYPHS.duration}
        className={DURATION_TILE_HEIGHT}
        // the doors are phone-tall until lg: so is their fan
        deck="fromLg"
        // a phone shows two doors on its first screen; the rest load as
        // they come into view
        loading={index < 2 ? 'eager' : 'lazy'}
        size="compact"
        tile={tile}
      />
    ),
  }));
  return <DurationRow cells={cells} />;
}
