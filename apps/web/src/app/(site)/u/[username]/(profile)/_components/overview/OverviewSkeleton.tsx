import OwnerVisitor from '@/components/ui/viewer/OwnerVisitor';
import LaneColumns from '../blocks/LaneColumns';
import Placeholder from '../blocks/Placeholder';
import { AlsoWatchingSkeleton } from '../visitor/AlsoWatching';
import { BothWatchSkeleton } from '../visitor/BothWatch';
import { TasteSplitSkeleton } from '../visitor/TasteSplit';
import { FavouritesSkeleton } from './Favourites';
import { FromYourCircleSkeleton } from './FromYourCircle';
import { OwnerLanesSkeleton } from './OwnerLanes';
import { OwnerSetupSkeleton } from './OwnerSetup';
import { RecentlyWatchedSkeleton } from './RecentlyWatched';
import { OwnerUpNextSkeleton, UpNextSkeleton } from './UpNext';

/**
 * The overview before the viewer is known: both variants' blocks in their
 * places, one shown before the first paint (`OwnerVisitor`), so the footer
 * and the page's length don't jump when the blocks stream in. Keep each in
 * step with `OwnerOverview` and `VisitorOverview`.
 */
export default function OverviewSkeleton() {
  return (
    <>
      <OwnerVisitor owner={<OwnerSkeleton />} visitor={<VisitorSkeleton />} />
      {/* both end on these: drawn once, not in each variant */}
      <Placeholder name="favourites">
        <FavouritesSkeleton />
      </Placeholder>
      <Placeholder name="recently-watched">
        <RecentlyWatchedSkeleton />
      </Placeholder>
    </>
  );
}

function OwnerSkeleton() {
  return (
    <>
      <OwnerSetupSkeleton />
      <Placeholder name="up-next">
        <OwnerUpNextSkeleton />
      </Placeholder>
      <OwnerLanesSkeleton />
      <Placeholder name="from-your-circle">
        <FromYourCircleSkeleton />
      </Placeholder>
    </>
  );
}

const VISITOR_FIRST = (
  <Placeholder name="you-both-watch">
    <BothWatchSkeleton />
  </Placeholder>
);
const VISITOR_SECOND = (
  <>
    <Placeholder name="also-watching">
      <AlsoWatchingSkeleton />
    </Placeholder>
    <Placeholder name="where-your-tastes-split">
      <TasteSplitSkeleton />
    </Placeholder>
  </>
);

function VisitorSkeleton() {
  return (
    <>
      <Placeholder name="watching-now">
        <UpNextSkeleton visitor />
      </Placeholder>
      <LaneColumns first={VISITOR_FIRST} second={VISITOR_SECOND} />
    </>
  );
}
