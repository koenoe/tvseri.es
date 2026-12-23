'use client';

import { type ReactNode, useState } from 'react';

import cn from '@/lib/cn';
import {
  VISITOR_LANES,
  type VisitorLane,
  visitorLanesOf,
} from '@/lib/profile/lanePlacement';

/**
 * A visitor's three blocks: one stack below 1280px, two lanes from there, where
 * one block stands beside the other two. The page order never changes, only
 * which one has a lane to itself, so it reads left to right and down either way.
 * The last row takes what the taller side needs, so nothing opens between the
 * two. Kept while the page is open, as the owner's lanes are.
 */
export default function VisitorLaneColumns({
  alone,
  blocks,
}: Readonly<{
  alone: VisitorLane;
  blocks: Readonly<Record<VisitorLane, ReactNode>>;
}>) {
  const [held] = useState(alone);
  const [first, second] = visitorLanesOf(held);
  return (
    <div className="flex flex-col gap-5 xl:grid xl:grid-cols-2 xl:grid-rows-[auto_1fr] xl:items-start">
      {VISITOR_LANES.map((name) => {
        const isAlone = name === held;
        const className = cn(
          'min-w-0',
          first.includes(name) ? 'xl:col-start-1' : 'xl:col-start-2',
          isAlone && 'xl:row-span-2',
          name === (first[1] ?? second[1])
            ? 'xl:row-start-2'
            : 'xl:row-start-1',
        );
        return (
          <div className={className} key={name}>
            {blocks[name]}
          </div>
        );
      })}
    </div>
  );
}
