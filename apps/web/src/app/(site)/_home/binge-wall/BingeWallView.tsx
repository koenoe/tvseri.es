import type { BingeWall as Wall } from '@tvseri.es/schemas';

import { placeWalls } from '@/lib/home/bingeWall/places';

import BingeWall from './BingeWall';
import { startOf } from './start';

/** The walls in place, on the server; nothing when there is no wall to draw */
export default function BingeWallView({
  day,
  walls,
}: Readonly<{ day: string; walls: ReadonlyArray<Wall> }>) {
  if (walls.length === 0) {
    return null;
  }
  const { nests, placed } = placeWalls(walls);
  const start = startOf(walls);
  return <BingeWall day={day} nests={nests} placed={placed} start={start} />;
}
