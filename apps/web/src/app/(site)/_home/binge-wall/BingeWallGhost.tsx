import type { CSSProperties } from 'react';

import { PULSE } from '@/components/ui/ghost/ghosts';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';
import { placeWalls, type TimedWall } from '@/lib/home/bingeWall/places';
import {
  wallHeading,
  wallName,
  wallShortName,
} from '@/lib/home/bingeWall/words';

import {
  ghostNestClass,
  SLIDER,
  WALL,
  WALL_SECTION,
  WALL_TILE,
  WALL_TITLE,
} from './layout';
import SliderFace from './SliderFace';
import { startOf } from './start';

const TILE = cn(WALL_TILE, GHOST_FILL);
const PULSING_WALL = cn(WALL, PULSE);

/**
 * The wall while the viewer's own streams in (and under its failed state):
 * its heading, slider and the wall it opens on, laid out as everyone's is. The
 * viewer's own pictures may lie otherwise; the wall's box is the same.
 */
export default function BingeWallGhost({
  day,
  walls,
}: Readonly<{
  day: string;
  walls: ReadonlyArray<TimedWall>;
}>) {
  const start = startOf(walls);
  const wall = walls[start];
  if (!wall) {
    return null;
  }
  const when = { country: null, day };
  const { nests, placed } = placeWalls(walls);
  const names = walls.map(({ key }) => ({
    long: wallName(key, when),
    short: wallShortName(key, when),
  }));
  return (
    <div
      aria-hidden
      className={WALL_SECTION}
      data-placeholder="binge-wall"
      style={nests}
    >
      <p className={WALL_TITLE}>{wallHeading(wall.key, when)}</p>
      <div className={SLIDER}>
        <SliderFace level={start} names={names} />
      </div>
      <div className={PULSING_WALL}>
        {placed[start]?.tiles.map(({ style }) => (
          <span className={TILE} key={keyOf(style)} style={style} />
        ))}
        {start > 0 ? <span className={ghostNestClass(start)} /> : null}
      </div>
    </div>
  );
}

/** Its place is what tells one empty tile from the next */
const keyOf = (style: CSSProperties) => JSON.stringify(style);
