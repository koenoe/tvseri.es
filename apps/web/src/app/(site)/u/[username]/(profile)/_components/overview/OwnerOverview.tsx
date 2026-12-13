import type { Profile } from '../../_data/profile';

import Hole from '../blocks/Hole';
import AlmostDone, { AlmostDoneSkeleton } from './AlmostDone';
import CatchingUp, { CatchingUpSkeleton } from './CatchingUp';
import ComingUp, { ComingUpSkeleton } from './ComingUp';
import Favourites, { FavouritesSkeleton } from './Favourites';
import FromYourCircle, { FromYourCircleSkeleton } from './FromYourCircle';
import OutNow, { OutNowSkeleton } from './OutNow';
import Paused, { PausedSkeleton } from './Paused';
import RecentlyWatched, { RecentlyWatchedSkeleton } from './RecentlyWatched';
import OwnerSetup from './OwnerSetup';
import SeasonLedger, { SeasonLedgerSkeleton } from './SeasonLedger';
import UpNext, { OWNER_UP_NEXT, OwnerUpNextSkeleton } from './UpNext';

/**
 * The overview is fetched once per render (`loadOverview`); every block streams
 * in its own hole.
 */
export default function OwnerOverview({
  profile,
}: Readonly<{ profile: Profile }>) {
  return (
    <>
      {/* One hole: Finish setting up arrives with Up next, so it never
          pushes the page down after the fact */}
      <Hole
        className={OWNER_UP_NEXT}
        fallback={<OwnerUpNextSkeleton />}
        title="Up next"
      >
        <OwnerSetup profile={profile} />
        <UpNext profile={profile} />
      </Hole>
      {/* two lanes from 1280px, where each is 416px; below that
          they stack, so a lane is never narrower than a phone's */}
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-5">
          <Hole fallback={<AlmostDoneSkeleton />} title="Almost done">
            <AlmostDone profile={profile} />
          </Hole>
          <Hole fallback={<SeasonLedgerSkeleton />} title="Season ledger">
            <SeasonLedger profile={profile} />
          </Hole>
          <Hole fallback={<PausedSkeleton />} title="Paused">
            <Paused profile={profile} />
          </Hole>
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <Hole fallback={<OutNowSkeleton />} title="Out now">
            <OutNow profile={profile} />
          </Hole>
          <Hole fallback={<CatchingUpSkeleton />} title="Catching up">
            <CatchingUp profile={profile} />
          </Hole>
          <Hole fallback={<ComingUpSkeleton />} title="Coming up">
            <ComingUp profile={profile} />
          </Hole>
        </div>
      </div>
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
