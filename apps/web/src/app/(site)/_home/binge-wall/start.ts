import type { BingeWall } from '@tvseri.es/schemas';

/** It opens on the weekend, with tonight in its corner; without one, on the shortest */
export const startOf = (walls: ReadonlyArray<Pick<BingeWall, 'key'>>): number =>
  Math.max(
    0,
    walls.findIndex(({ key }) => key === 'weekend'),
  );
