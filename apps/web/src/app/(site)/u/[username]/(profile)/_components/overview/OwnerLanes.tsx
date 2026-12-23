import type { Ledger } from '@tvseri.es/schemas';
import { unstable_rethrow } from 'next/navigation';
import { type ComponentType, type ReactNode, Suspense } from 'react';

import { apiFetch } from '@/lib/api/client';
import { loadOverview, loadWaitingFor } from '../../_data/overview';
import { type Profile, withToken } from '../../_data/profile';
import Hole from '../blocks/Hole';
import type { LaneBlockProps } from '../blocks/laneBlock';
import Placeholder from '../blocks/Placeholder';
import AlmostDone, { AlmostDoneSkeleton } from './AlmostDone';
import CatchingUp, { CatchingUpSkeleton } from './CatchingUp';
import ComingUp, { ComingUpSkeleton } from './ComingUp';
import {
  BUSY_PLACEMENT,
  LANE_ORDER,
  type LaneName,
  type LaneRows,
  placeLanes,
} from './lanePlacement';
import OutNow, { OutNowSkeleton } from './OutNow';
import OwnerLaneColumns from './OwnerLaneColumns';
import Paused, { PausedSkeleton } from './Paused';
import SeasonLedger, { SeasonLedgerSkeleton } from './SeasonLedger';

const LANES: Readonly<
  Record<
    LaneName,
    Readonly<{
      Block: ComponentType<LaneBlockProps>;
      Skeleton: ComponentType;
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
    Skeleton: ComingUpSkeleton,
    title: 'Coming up',
  },
  'out-now': { Block: OutNow, Skeleton: OutNowSkeleton, title: 'Out now' },
  paused: { Block: Paused, Skeleton: PausedSkeleton, title: 'Paused' },
  'season-ledger': {
    Block: SeasonLedger,
    Skeleton: SeasonLedgerSkeleton,
    title: 'Season ledger',
  },
};

/**
 * The owner's six blocks over two lanes. Which lane a block stands in follows
 * from how much each has to show (`placeLanes`), so it is known before any of
 * them draws; each then streams, and fails, in its own hole.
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
  const rows = await loadRowsOrNull(profile);
  const blocks = byName(LANE_ORDER, (name) => {
    const { Block, Skeleton, title } = LANES[name];
    return (
      <Hole fallback={<Skeleton />} title={title}>
        <Block profile={profile} />
      </Hole>
    );
  });
  const none = rows ? LANE_ORDER.filter((name) => rows[name] === 0) : [];
  const empty = byName(none, (name) => {
    const { Block } = LANES[name];
    return <Block id={`${name}-end`} profile={profile} />;
  });
  const placement = rows ? placeLanes(rows) : BUSY_PLACEMENT;
  return (
    <OwnerLaneColumns blocks={blocks} empty={empty} placement={placement} />
  );
}

const NOTHING = {};

export function OwnerLanesSkeleton() {
  const blocks = byName(LANE_ORDER, (name) => {
    const { Skeleton } = LANES[name];
    return (
      <Placeholder name={name}>
        <Skeleton />
      </Placeholder>
    );
  });
  return (
    <OwnerLaneColumns
      blocks={blocks}
      empty={NOTHING}
      placement={BUSY_PLACEMENT}
    />
  );
}

const byName = (
  names: ReadonlyArray<LaneName>,
  draw: (name: LaneName) => ReactNode,
) =>
  Object.fromEntries(names.map((name) => [name, draw(name)])) as Record<
    LaneName,
    ReactNode
  >;

/**
 * The reads are the blocks' own (the API client memoises them), so they cost
 * nothing extra. Null when one failed: its block shows the error itself, as
 * tall as its placeholder.
 */
async function loadRowsOrNull(profile: Profile): Promise<LaneRows | null> {
  try {
    const [rows, ledger] = await Promise.all([
      loadRows(profile),
      // the list alone: its episodes' names can take longer, and only the ledger waits for them
      apiFetch<Ledger>('/me/ledger', withToken(profile)),
    ]);
    return { ...rows, 'season-ledger': ledger.shows.length };
  } catch (error) {
    unstable_rethrow(error);
    return null;
  }
}

async function loadRows(
  profile: Profile,
): Promise<Omit<LaneRows, 'season-ledger'>> {
  const [overview, waiting] = await Promise.all([
    loadOverview(profile),
    loadWaitingFor(profile),
  ]);
  const back = waiting.items.filter((item) => item.state === 'dated');
  return {
    'almost-done': overview.almostDone.items.length,
    'catching-up': overview.catchingUp.length,
    'coming-up':
      overview.comingUp.length +
      (overview.heldLater?.length ?? 0) +
      back.length,
    'out-now': overview.outNow.length,
    paused: overview.paused.length,
  };
}
