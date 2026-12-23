import type { Profile } from '../../_data/profile';
import Hole from '../blocks/Hole';
import LaneColumns from '../blocks/LaneColumns';
import AlsoWatching, { AlsoWatchingSkeleton } from '../visitor/AlsoWatching';
import BothWatch, { BothWatchSkeleton } from '../visitor/BothWatch';
import TasteSplit, { TasteSplitSkeleton } from '../visitor/TasteSplit';
import Favourites, { FavouritesSkeleton } from './Favourites';
import RecentlyWatched, { RecentlyWatchedSkeleton } from './RecentlyWatched';
import UpNext, { UpNextSkeleton } from './UpNext';

/**
 * Someone else's profile, read as a match. The owner's lanes and From your
 * circle are not rendered.
 */
export default function VisitorOverview({
  profile,
}: Readonly<{ profile: Profile }>) {
  const first = (
    <Hole fallback={<BothWatchSkeleton />} title="You both watch">
      <BothWatch profile={profile} />
    </Hole>
  );
  const second = (
    <>
      <Hole fallback={<AlsoWatchingSkeleton />} title="Also watching">
        <AlsoWatching profile={profile} />
      </Hole>
      <Hole fallback={<TasteSplitSkeleton />} title="Where your tastes split">
        <TasteSplit profile={profile} />
      </Hole>
    </>
  );
  return (
    <>
      <Hole fallback={<UpNextSkeleton visitor />} title="Watching now">
        <UpNext profile={profile} />
      </Hole>
      <LaneColumns first={first} second={second} />
      <Hole fallback={<FavouritesSkeleton />} title="Favourites">
        <Favourites profile={profile} />
      </Hole>
      <Hole fallback={<RecentlyWatchedSkeleton />} title="Recently watched">
        <RecentlyWatched profile={profile} />
      </Hole>
    </>
  );
}
