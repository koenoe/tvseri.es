import { unstable_rethrow } from 'next/navigation';
import { type ComponentType, type ReactNode, Suspense } from 'react';
import {
  type LaneBlock,
  OWNER_BUSY,
  OWNER_LANES,
  type OwnerLane,
  placeOwnerLanes,
} from '@/lib/profile/lanePlacement';
import { loadOverview } from '../../_data/overview';
import type { Profile } from '../../_data/profile';
import Hole from '../blocks/Hole';
import type { LaneBlockProps } from '../blocks/laneBlock';
import Placeholder from '../blocks/Placeholder';
import AlmostDone, { AlmostDoneSkeleton } from './AlmostDone';
import CatchingUp, { CatchingUpSkeleton } from './CatchingUp';
import ComingUp, { ComingUpSkeleton } from './ComingUp';
import { ownerLaneBlocks } from './laneHeights';
import OutNow, { OutNowSkeleton } from './OutNow';
import OwnerLaneColumns from './OwnerLaneColumns';
import Paused, { PausedSkeleton } from './Paused';
import SeasonLedger, { SeasonLedgerSkeleton } from './SeasonLedger';

const LANES: Readonly<
  Record<
    OwnerLane,
    Readonly<{
      Block: ComponentType<LaneBlockProps>;
      Skeleton: ComponentType;
      /** waits for more than the overview, which the lanes have already */
      ownRead?: boolean;
      title: string;
    }>
  >
> = {
  'almost-done': {
    Block: AlmostDone,
    Skeleton: AlmostDoneSkeleton,
    title: 'Almost done',
  },
  'catching-up': {
    Block: CatchingUp,
    Skeleton: CatchingUpSkeleton,
    title: 'Catching up',
  },
  'coming-up': {
    Block: ComingUp,
    ownRead: true,
    Skeleton: ComingUpSkeleton,
    title: 'Coming up',
  },
  'out-now': { Block: OutNow, Skeleton: OutNowSkeleton, title: 'Out now' },
  paused: { Block: Paused, Skeleton: PausedSkeleton, title: 'Paused' },
  'season-ledger': {
    Block: SeasonLedger,
    ownRead: true,
    Skeleton: SeasonLedgerSkeleton,
    title: 'Season ledger',
  },
};

/**
 * The owner's six blocks over two lanes. Which lane a block stands in follows
 * from how much each has to show (`placeOwnerLanes`), so it is known before any of
 * them draws. A block with a read of its own then streams in; each fails alone.
 */
export default function OwnerLanes({
  profile,
}: Readonly<{ profile: Profile }>) {
  return (
    <Suspense fallback={<OwnerLanesSkeleton />}>
      <PlacedLanes profile={profile} />
    </Suspense>
  );
}

async function PlacedLanes({ profile }: Readonly<{ profile: Profile }>) {
  const placed = await loadBlocks(profile);
  const isRead = placed.length > 0;
  const blocks = byName(OWNER_LANES, (name) => {
    const { Block, ownRead, Skeleton, title } = LANES[name];
    const settled = isRead && !ownRead;
    return (
      <Hole fallback={<Skeleton />} settled={settled} title={title}>
        <Block profile={profile} />
      </Hole>
    );
  });
  const none = placed.flatMap((block) => (block.empty ? [block.name] : []));
  const empty = byName(none, (name) => {
    const { Block } = LANES[name];
    return <Block id={`${name}-end`} profile={profile} />;
  });
  const placement = isRead ? placeOwnerLanes(placed) : OWNER_BUSY;
  return (
    <OwnerLaneColumns blocks={blocks} empty={empty} placement={placement} />
  );
}

const NOTHING = {};

export function OwnerLanesSkeleton() {
  const blocks = byName(OWNER_LANES, (name) => {
    const { Skeleton } = LANES[name];
    return (
      <Placeholder name={name}>
        <Skeleton />
      </Placeholder>
    );
  });
  return (
    <OwnerLaneColumns blocks={blocks} empty={NOTHING} placement={OWNER_BUSY} />
  );
}

const byName = (
  names: ReadonlyArray<OwnerLane>,
  draw: (name: OwnerLane) => ReactNode,
) =>
  Object.fromEntries(names.map((name) => [name, draw(name)])) as Record<
    OwnerLane,
    ReactNode
  >;

/**
 * The one read the blocks wait for anyway (the API client memoises it): the
 * ledger's own is slower, so the overview says what it will hold. None when it
 * failed: each block shows the error itself, as tall as its placeholder.
 */
async function loadBlocks(
  profile: Profile,
): Promise<ReadonlyArray<LaneBlock<OwnerLane>>> {
  try {
    return ownerLaneBlocks(await loadOverview(profile));
  } catch (error) {
    unstable_rethrow(error);
    return [];
  }
}
