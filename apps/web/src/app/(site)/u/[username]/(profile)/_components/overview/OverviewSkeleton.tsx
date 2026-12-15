import type { ReactNode } from 'react';

import OwnerVisitor from '@/components/ui/viewer/OwnerVisitor';
import { AlsoWatchingSkeleton } from '../visitor/AlsoWatching';
import { BothWatchSkeleton } from '../visitor/BothWatch';
import { TasteSplitSkeleton } from '../visitor/TasteSplit';
import { AlmostDoneSkeleton } from './AlmostDone';
import { CatchingUpSkeleton } from './CatchingUp';
import { ComingUpSkeleton } from './ComingUp';
import { FavouritesSkeleton } from './Favourites';
import { FromYourCircleSkeleton } from './FromYourCircle';
import { OutNowSkeleton } from './OutNow';
import { OwnerSetupSkeleton } from './OwnerSetup';
import { PausedSkeleton } from './Paused';
import { RecentlyWatchedSkeleton } from './RecentlyWatched';
import { SeasonLedgerSkeleton } from './SeasonLedger';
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
      <Ph name="favourites">
        <FavouritesSkeleton />
      </Ph>
      <Ph name="recently-watched">
        <RecentlyWatchedSkeleton />
      </Ph>
    </>
  );
}

/** The block's box for the parity spec (`Hole` does the same once it streams) */
function Ph({
  children,
  name,
}: Readonly<{ children: ReactNode; name: string }>) {
  return <div data-placeholder={name}>{children}</div>;
}

function OwnerSkeleton() {
  return (
    <>
      <OwnerSetupSkeleton />
      <Ph name="up-next">
        <OwnerUpNextSkeleton />
      </Ph>
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-5">
          <Ph name="almost-done">
            <AlmostDoneSkeleton />
          </Ph>
          <Ph name="season-ledger">
            <SeasonLedgerSkeleton />
          </Ph>
          <Ph name="paused">
            <PausedSkeleton />
          </Ph>
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <Ph name="out-now">
            <OutNowSkeleton />
          </Ph>
          <Ph name="catching-up">
            <CatchingUpSkeleton />
          </Ph>
          <Ph name="coming-up">
            <ComingUpSkeleton />
          </Ph>
        </div>
      </div>
      <Ph name="from-your-circle">
        <FromYourCircleSkeleton />
      </Ph>
    </>
  );
}

function VisitorSkeleton() {
  return (
    <>
      <Ph name="watching-now">
        <UpNextSkeleton title="Watching now" />
      </Ph>
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-5">
          <Ph name="you-both-watch">
            <BothWatchSkeleton />
          </Ph>
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <Ph name="also-watching">
            <AlsoWatchingSkeleton />
          </Ph>
          <Ph name="where-your-tastes-split">
            <TasteSplitSkeleton />
          </Ph>
        </div>
      </div>
    </>
  );
}
