import { unstable_rethrow } from 'next/navigation';
import {
  placeVisitorLanes,
  VISITOR_BUSY,
  type VisitorLane,
} from '@/lib/profile/lanePlacement';
import type { Profile } from '../../_data/profile';
import Hole from '../blocks/Hole';
import Placeholder from '../blocks/Placeholder';
import AlsoWatching, {
  AlsoWatchingSkeleton,
  loadAlsoWatching,
} from '../visitor/AlsoWatching';
import BothWatch, { BothWatchSkeleton } from '../visitor/BothWatch';
import { loadMatch } from '../visitor/loadMatch';
import TasteSplit, { TasteSplitSkeleton } from '../visitor/TasteSplit';
import { visitorLaneBlocks } from './laneHeights';
import VisitorLaneColumns from './VisitorLaneColumns';

/**
 * A visitor's three blocks, placed by what each has to show, as the owner's
 * are. It waits for that, so the page gives it a boundary (`VisitorOverview`).
 */
export default async function VisitorLanes({
  profile,
}: Readonly<{ profile: Profile }>) {
  const alone = await loadAlone(profile);
  // A failed read shows in its own block, which then streams and fails alone
  const settled = alone !== null;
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
  return <VisitorLaneColumns alone={alone ?? VISITOR_BUSY} blocks={blocks} />;
}

const GHOSTS = {
  'also-watching': (
    <Placeholder name="also-watching">
      <AlsoWatchingSkeleton />
    </Placeholder>
  ),
  'where-your-tastes-split': (
    <Placeholder name="where-your-tastes-split">
      <TasteSplitSkeleton />
    </Placeholder>
  ),
  'you-both-watch': (
    <Placeholder name="you-both-watch">
      <BothWatchSkeleton />
    </Placeholder>
  ),
};

export function VisitorLanesSkeleton() {
  return <VisitorLaneColumns alone={VISITOR_BUSY} blocks={GHOSTS} />;
}

/** Placed from the blocks' own reads (memoised); null when one failed */
async function loadAlone(profile: Profile): Promise<VisitorLane | null> {
  try {
    const [{ match, split }, { items }] = await Promise.all([
      loadMatch(profile),
      loadAlsoWatching(profile),
    ]);
    return placeVisitorLanes(
      visitorLaneBlocks({
        also: items.length,
        both: match.sharedShows.length,
        split: [split.theirs, split.yours].filter(Boolean).length,
        username: profile.user.username,
      }),
    );
  } catch (error) {
    unstable_rethrow(error);
    return null;
  }
}
