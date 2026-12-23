import type { ReactNode } from 'react';

import type { Lanes } from '@/lib/profile/lanePlacement';
import { GHOST_LANES } from './laneGhosts';
import { LANE, LANES } from './laneLayout';

/**
 * The lanes' placeholder: without a hint the lanes of a busy profile, with one
 * each block where it stood here last (`laneGhostRules`).
 */
export default function LaneGhostColumns<Name extends string>({
  ghosts,
  lanes,
}: Readonly<{
  ghosts: Readonly<Record<Name, ReactNode>>;
  lanes: Lanes<Name>;
}>) {
  const lane = (names: ReadonlyArray<Name>) => (
    <div className={LANE}>
      {names.map((name) => (
        <div data-placeholder={name} key={name}>
          {ghosts[name]}
        </div>
      ))}
    </div>
  );
  return (
    <div className={LANES} {...GHOST_LANES}>
      {lane(lanes[0])}
      {lane(lanes[1])}
    </div>
  );
}
