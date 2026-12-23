import { unstable_rethrow } from 'next/navigation';
import { Suspense } from 'react';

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
import {
  placeVisitorLanes,
  VISITOR_BUSY,
  type VisitorLane,
} from './lanePlacement';
import VisitorLaneColumns from './VisitorLaneColumns';

/** A visitor's three blocks, placed by what each has to show, as the owner's are */
export default function VisitorLanes({
  profile,
}: Readonly<{ profile: Profile }>) {
  return (
    <Suspense fallback={<VisitorLanesSkeleton />}>
      <PlacedLanes profile={profile} />
    </Suspense>
  );
}

async function PlacedLanes({ profile }: Readonly<{ profile: Profile }>) {
  const alone = await loadAlone(profile);
  const blocks = {
    'also-watching': (
      <Hole fallback={<AlsoWatchingSkeleton />} title="Also watching">
        <AlsoWatching profile={profile} />
      </Hole>
    ),
    'where-your-tastes-split': (
      <Hole fallback={<TasteSplitSkeleton />} title="Where your tastes split">
        <TasteSplit profile={profile} />
      </Hole>
    ),
    'you-both-watch': (
      <Hole fallback={<BothWatchSkeleton />} title="You both watch">
        <BothWatch profile={profile} />
      </Hole>
    ),
  };
  return <VisitorLaneColumns alone={alone} blocks={blocks} />;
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

/** The blocks' own reads; when one failed its block shows the error itself */
async function loadAlone(profile: Profile): Promise<VisitorLane> {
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
    return VISITOR_BUSY;
  }
}
