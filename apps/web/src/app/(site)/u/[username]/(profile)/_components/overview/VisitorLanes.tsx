import { unstable_rethrow } from 'next/navigation';
import {
  placeVisitorLanes,
  VISITOR_BUSY,
  type VisitorLane,
  visitorLanesOf,
} from '@/lib/profile/lanePlacement';
import type { Profile } from '../../_data/profile';
import Hole from '../blocks/Hole';
import AlsoWatching, {
  AlsoWatchingSkeleton,
  loadAlsoWatching,
} from '../visitor/AlsoWatching';
import BothWatch, { BothWatchSkeleton } from '../visitor/BothWatch';
import { loadMatch } from '../visitor/loadMatch';
import TasteSplit, { TasteSplitSkeleton } from '../visitor/TasteSplit';
import LaneGhostColumns from './LaneGhostColumns';
import LanesHint from './LanesHint';
import { laneGhostRules } from './laneGhostRules';
import { type DrawnBlock, visitorLaneBlocks } from './laneHeights';
import VisitorLaneColumns from './VisitorLaneColumns';

/**
 * A visitor's three blocks, placed by what each has to show, as the owner's
 * are. It waits for that, so the page gives it a boundary (`VisitorOverview`).
 */
export default async function VisitorLanes({
  profile,
}: Readonly<{ profile: Profile }>) {
  const placed = await loadBlocks(profile);
  // A failed read shows in its own block, which then streams and fails alone
  const settled = placed !== null;
  const blocks = {
    'also-watching': (
      <Hole
        fallback={<AlsoWatchingSkeleton />}
        settled={settled}
        title="Also watching"
      >
        <AlsoWatching profile={profile} />
      </Hole>
    ),
    'where-your-tastes-split': (
      <Hole
        fallback={<TasteSplitSkeleton />}
        settled={settled}
        title="Where your tastes split"
      >
        <TasteSplit profile={profile} />
      </Hole>
    ),
    'you-both-watch': (
      <Hole
        fallback={<BothWatchSkeleton />}
        settled={settled}
        title="You both watch"
      >
        <BothWatch profile={profile} />
      </Hole>
    ),
  };
  if (!placed) {
    return <VisitorLaneColumns blocks={blocks} placement={VISITOR_BUSY} />;
  }
  const placement = placeVisitorLanes(placed);
  const rules = laneGhostRules(placed, visitorLanesOf(placement));
  return (
    <>
      <VisitorLaneColumns blocks={blocks} placement={placement} />
      <LanesHint profile={profile.user.username} rules={rules} />
    </>
  );
}

const GHOSTS = {
  'also-watching': <AlsoWatchingSkeleton />,
  'where-your-tastes-split': <TasteSplitSkeleton />,
  'you-both-watch': <BothWatchSkeleton />,
};

const BUSY = visitorLanesOf(VISITOR_BUSY);

export function VisitorLanesSkeleton() {
  return <LaneGhostColumns ghosts={GHOSTS} lanes={BUSY} />;
}

/**
 * What the three have to show, from their own reads (memoised); null when one
 * failed
 */
async function loadBlocks(
  profile: Profile,
): Promise<ReadonlyArray<DrawnBlock<VisitorLane>> | null> {
  try {
    const [{ match, split }, { items }] = await Promise.all([
      loadMatch(profile),
      loadAlsoWatching(profile),
    ]);
    return visitorLaneBlocks({
      also: items.length,
      both: match.sharedShows.length,
      split: [split.theirs, split.yours].filter(Boolean).length,
      username: profile.user.username,
    });
  } catch (error) {
    unstable_rethrow(error);
    return null;
  }
}
