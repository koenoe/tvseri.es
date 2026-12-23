import { Suspense } from 'react';

import type { Profile } from '../../_data/profile';

import Hole from '../blocks/Hole';
import Favourites, { FavouritesSkeleton } from './Favourites';
import FromYourCircle, { FromYourCircleSkeleton } from './FromYourCircle';
import OwnerLanes from './OwnerLanes';
import OwnerSetup, { OwnerSetupSkeleton } from './OwnerSetup';
import RecentlyWatched, { RecentlyWatchedSkeleton } from './RecentlyWatched';
import UpNext, { OwnerUpNextSkeleton } from './UpNext';

/**
 * The overview is fetched once per render (`loadOverview`); every block streams
 * in its own hole.
 */
export default function OwnerOverview({
  profile,
}: Readonly<{ profile: Profile }>) {
  return (
    <>
      {/* its own hole, so its read never holds Up next back; closed, it
          draws nothing and leaves no gap in the column */}
      <Suspense fallback={<OwnerSetupSkeleton />}>
        <OwnerSetup profile={profile} />
      </Suspense>
      <Hole fallback={<OwnerUpNextSkeleton />} title="Up next">
        <UpNext profile={profile} />
      </Hole>
      <OwnerLanes profile={profile} />
      <Hole fallback={<FromYourCircleSkeleton />} title="From your circle">
        <FromYourCircle profile={profile} />
      </Hole>
      <Hole fallback={<FavouritesSkeleton />} title="Favourites">
        <Favourites profile={profile} />
      </Hole>
      <Hole fallback={<RecentlyWatchedSkeleton />} title="Recently watched">
        <RecentlyWatched profile={profile} />
      </Hole>
    </>
  );
}
