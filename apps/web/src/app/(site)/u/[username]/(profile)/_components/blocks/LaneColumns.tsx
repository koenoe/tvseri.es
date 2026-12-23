import type { ReactNode } from 'react';

/**
 * Below 1280px the lanes are no boxes of their own (`contents`): one stack
 * with one gap, also where a lane has nothing to show at that width
 */
const LANE = 'contents xl:flex xl:min-w-0 xl:flex-col xl:gap-5';

/**
 * Two lanes from 1280px, where each is 416px; below that they stack, so a lane
 * is never narrower than a phone's.
 */
export default function LaneColumns({
  first,
  second,
}: Readonly<{ first: ReactNode; second: ReactNode }>) {
  return (
    <div className="flex flex-col gap-5 xl:grid xl:grid-cols-2 xl:items-start">
      <div className={LANE}>{first}</div>
      <div className={LANE}>{second}</div>
    </div>
  );
}
