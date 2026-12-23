'use client';

import { type ReactNode, useState } from 'react';

import LaneColumns from '../blocks/LaneColumns';
import { LANE_ORDER, type LaneName, type LanePlacement } from './lanePlacement';

/**
 * The owner's blocks in their lanes. An empty one is drawn twice, one of them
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
  blocks: Readonly<Record<LaneName, ReactNode>>;
  /** The blocks with nothing in them, to close a lane with */
  empty: Readonly<Partial<Record<LaneName, ReactNode>>>;
  placement: LanePlacement;
}>) {
  const [{ cut, ends }] = useState(placement);
  const atEnd = (name: LaneName) =>
    name in empty && ends.some((names) => names.includes(name));
  const laneOf = (
    names: ReadonlyArray<LaneName>,
    end: ReadonlyArray<LaneName>,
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
        <div className="max-xl:hidden" key={`${name}-end`}>
          {empty[name]}
        </div>
      ))}
    </>
  );
  const first = laneOf(LANE_ORDER.slice(0, cut), ends[0]);
  const second = laneOf(LANE_ORDER.slice(cut), ends[1]);
  return <LaneColumns first={first} second={second} />;
}
