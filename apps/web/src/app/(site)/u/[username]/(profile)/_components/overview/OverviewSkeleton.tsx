import OwnerVisitor from '@/components/ui/viewer/OwnerVisitor';
import Placeholder from '../blocks/Placeholder';
import { FavouritesSkeleton } from './Favourites';
import { FromYourCircleSkeleton } from './FromYourCircle';
import { OwnerLanesSkeleton } from './OwnerLanes';
import { OwnerSetupSkeleton } from './OwnerSetup';
import { RecentlyWatchedSkeleton } from './RecentlyWatched';
import { OwnerUpNextSkeleton, UpNextSkeleton } from './UpNext';
import { VisitorLanesSkeleton } from './VisitorLanes';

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

function VisitorSkeleton() {
  return (
    <>
      <Placeholder name="watching-now">
        <UpNextSkeleton visitor />
      </Placeholder>
      <VisitorLanesSkeleton />
    </>
  );
}
