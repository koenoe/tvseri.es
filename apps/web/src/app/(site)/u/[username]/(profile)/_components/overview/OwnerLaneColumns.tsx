'use client';

import { type ReactNode, useState } from 'react';

import {
  OWNER_LANES,
  type OwnerLane,
  type OwnerPlacement,
} from '@/lib/profile/lanePlacement';
import { LANE, LANES } from './laneLayout';

/**
 * The owner's blocks in two lanes from 1280px, where each is 416px; below that
 * they stack, so a lane is never narrower than a phone's. An empty one is drawn twice, one of them
 * shown at a time: in its place in the stack, and from 1280px at the end of a
 * lane, so what is read and tabbed through follows what is seen at both widths.
 *
 * The placement is kept while the page is open: a mark that empties a block
 * reads the page again, and nothing may jump to the other lane then. An empty
 * block that fills opens in its own place.
 */
export default function OwnerLaneColumns({
  blocks,
  empty,
  placement,
}: Readonly<{
  blocks: Readonly<Record<OwnerLane, ReactNode>>;
  /** The blocks with nothing in them, to close a lane with */
  empty: Readonly<Partial<Record<OwnerLane, ReactNode>>>;
  placement: OwnerPlacement;
}>) {
  const [{ cut, ends }] = useState(placement);
  const atEnd = (name: OwnerLane) =>
    name in empty && ends.some((names) => names.includes(name));
  const laneOf = (
    names: ReadonlyArray<OwnerLane>,
    end: ReadonlyArray<OwnerLane>,
  ) => (
    <>
      {names.map((name) => {
        const className = atEnd(name) ? 'xl:hidden' : undefined;
        return (
          <div className={className} key={name}>
            {blocks[name]}
          </div>
        );
      })}
      {end.filter(atEnd).map((name) => (
        <div className="max-xl:hidden" data-slot={name} key={`${name}-end`}>
          {empty[name]}
        </div>
      ))}
    </>
  );
  const first = laneOf(OWNER_LANES.slice(0, cut), ends[0]);
  const second = laneOf(OWNER_LANES.slice(cut), ends[1]);
  return (
    <div className={LANES}>
      <div className={LANE}>{first}</div>
      <div className={LANE}>{second}</div>
    </div>
  );
}
