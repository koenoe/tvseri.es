import { Suspense } from 'react';

import type { Profile } from '../../_data/profile';
import Hole from '../blocks/Hole';
import Placeholder from '../blocks/Placeholder';
import Favourites, { FavouritesSkeleton } from './Favourites';
import RecentlyWatched, { RecentlyWatchedSkeleton } from './RecentlyWatched';
import UpNext, { UpNextSkeleton } from './UpNext';
import VisitorLanes, { VisitorLanesSkeleton } from './VisitorLanes';

/**
 * Someone else's profile, read as a match. The owner's lanes and From your
 * circle are not rendered.
 */
export default function VisitorOverview({
  profile,
}: Readonly<{ profile: Profile }>) {
  return (
    <>
      <Hole fallback={<UpNextSkeleton visitor />} title="Watching now">
        <UpNext profile={profile} />
      </Hole>
      {/* shown together: the lanes can be far shorter than their placeholder,
          and would pull what is already drawn under them up the page */}
      <Suspense fallback={<LanesAndBelowSkeleton />}>
        <VisitorLanes profile={profile} />
        <Hole fallback={<FavouritesSkeleton />} title="Favourites">
          <Favourites profile={profile} />
        </Hole>
        <Hole fallback={<RecentlyWatchedSkeleton />} title="Recently watched">
          <RecentlyWatched profile={profile} />
        </Hole>
      </Suspense>
    </>
  );
}

function LanesAndBelowSkeleton() {
  return (
    <>
      <VisitorLanesSkeleton />
      <Placeholder name="favourites">
        <FavouritesSkeleton />
      </Placeholder>
      <Placeholder name="recently-watched">
        <RecentlyWatchedSkeleton />
      </Placeholder>
    </>
  );
}
