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
 * they stack, so a lane is never narrower than a phone's. The empty ones close
 * each lane, and the stack. Those under the first lane are drawn twice, one of
 * them shown at a time: from 1280px there, in the stack under the second lane's
 * blocks, so what is read and tabbed through follows what is seen at both widths.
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
  /** The blocks with nothing in them, drawn again to close the first lane with */
  empty: Readonly<Partial<Record<OwnerLane, ReactNode>>>;
  placement: OwnerPlacement;
}>) {
  const [{ cut, ends }] = useState(placement);
  const atEnd = (name: OwnerLane) =>
    name in empty && ends.some((names) => names.includes(name));
  const draw = (names: ReadonlyArray<OwnerLane>, className?: string) =>
    names.map((name) => (
      <div className={className} key={name}>
        {blocks[name]}
      </div>
    ));
  const inPlace = (name: OwnerLane) => !atEnd(name);
  const first = draw(OWNER_LANES.slice(0, cut).filter(inPlace));
  const second = draw(OWNER_LANES.slice(cut).filter(inPlace));
  const underFirst = ends[0].filter(atEnd);
  const underFirstAgain = underFirst.map((name) => (
    <div className="max-xl:hidden" data-slot={name} key={`${name}-end`}>
      {empty[name]}
    </div>
  ));
  const inStack = draw(underFirst, 'xl:hidden');
  const underSecond = draw(ends[1].filter(atEnd));
  return (
    <div className={LANES}>
      <div className={LANE}>
        {first}
        {underFirstAgain}
      </div>
      <div className={LANE}>
        {second}
        {inStack}
        {underSecond}
      </div>
    </div>
  );
}
