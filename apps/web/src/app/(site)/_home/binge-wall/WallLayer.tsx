import { memo } from 'react';

import cn from '@/lib/cn';
import type { PlacedWall } from '@/lib/home/bingeWall/places';

import { levelClass, WALL_COVERED, WALL_LAYER } from './layout';
import WallTile, { type OpenPick } from './WallTile';

/**
 * One wall at its place in the zoom. A shorter wall lies over the longer one
 * that holds it; one longer than the wall in view is behind it, and out of
 * sight until the wall moves (`drawn`). `label`: the wall's name.
 */
const WallLayer = memo(function WallLayer({
  covered,
  drawn,
  inert,
  label,
  level,
  onOpen,
  placed,
  walls,
}: Readonly<{
  /** A picture lies open over the wall */
  covered: boolean;
  drawn: boolean;
  /** Only the wall in view takes a press */
  inert: boolean;
  label: string;
  level: number;
  onOpen: OpenPick;
  placed: PlacedWall;
  /** how many there are, for the order they lie in */
  walls: number;
}>) {
  const layer = cn(
    WALL_LAYER,
    levelClass(level),
    !drawn && 'invisible',
    covered && WALL_COVERED,
  );
  const style = { zIndex: walls - level };
  return (
    <ul aria-label={label} className={layer} inert={inert} style={style}>
      {placed.wall.picks.map((pick, index) => {
        const place = placed.tiles[index];
        return place ? (
          <WallTile
            key={pick.series.id}
            onOpen={onOpen}
            pick={pick}
            place={place}
          />
        ) : null;
      })}
    </ul>
  );
});
WallLayer.displayName = 'WallLayer';

export default WallLayer;
