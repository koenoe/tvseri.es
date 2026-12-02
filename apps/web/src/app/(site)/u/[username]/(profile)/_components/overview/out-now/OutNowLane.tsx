'use client';

import type { OutNowItem } from '@tvseri.es/schemas';
import { type ReactNode, useMemo } from 'react';

import SwapIn from '@/components/motion/SwapIn';
import {
  useHiddenShows,
  useSeriesViews,
  useWaitingShows,
} from '@/lib/marking/hooks';

import CappedRows from '../../blocks/CappedRows';
import Lane, { LANE_BODY } from '../../blocks/Lane';
import { LANE_CAPS } from '../../blocks/laneCaps';
import useSettledEmpty from '../../blocks/useSettledEmpty';
import OutNowRow from '../lane-rows/OutNowRow';
import { liveOutNow } from './live';

/** The cyan-tinted lane (quieter when empty) */
const TINT =
  'bg-[rgb(0_255_255/0.05)] shadow-[inset_0_0_0_1px_rgb(0_255_255/0.14)]';
const TINT_EMPTY =
  'bg-[rgb(0_255_255/0.025)] shadow-[inset_0_0_0_1px_rgb(0_255_255/0.08)]';

/** A row as the server sends it, with its season's minutes when Up next has them */
export type OutNowRowView = Readonly<{
  item: OutNowItem;
  seasonRuntimes?: ReadonlyArray<number>;
}>;

/**
 * Out now as the viewer's marks in this tab have it (`liveOutNow`, read
 * through the marking core as Almost done and Catching up are): a new
 * episode with a mark folds out, a full season counts down and folds out
 * once watched, as does a show hidden from in progress anywhere in the
 * tab; the count follows the rows left, and the empty state (`empty`, the
 * server's) rises in once the last row has gone, the tint going quiet
 * with it.
 */
export default function OutNowLane({
  empty: emptyState,
  now,
  rows,
}: Readonly<{
  empty: ReactNode;
  /** The server's clock, for "Yesterday" */
  now: number;
  rows: ReadonlyArray<OutNowRowView>;
}>) {
  const items = useMemo(() => rows.map((row) => row.item), [rows]);
  const views = useSeriesViews(items);
  const hidden = useHiddenShows();
  const waiting = useWaitingShows(items);
  const live = useMemo(
    () =>
      rows.map((row, index) =>
        liveOutNow(row.item, views[index], row.seasonRuntimes),
      ),
    [rows, views],
  );
  const left = live.filter(
    (item): item is OutNowItem =>
      item !== null &&
      hidden[item.seriesId] !== true &&
      // B: an episode of the season waited for folds out; Season complete stays
      !(item.kind === 'episode' && waiting.has(item.seriesId)),
  );
  const { empty, onSettled } = useSettledEmpty(left.length);
  const laneRows = left.map((item) => {
    const releaseId = `${item.seriesId}-${item.kind}`;
    return <OutNowRow item={item} key={releaseId} now={now} />;
  });
  const body = empty ? (
    emptyState
  ) : (
    <CappedRows
      as="ul"
      cap={LANE_CAPS.outNow}
      className="px-1 pt-0.5 pb-1"
      gap="5"
      onSettled={onSettled}
      rows={laneRows}
    />
  );
  const swapKey = empty ? 'empty' : 'rows';
  const glow = !empty;
  return (
    <Lane
      className={empty ? TINT_EMPTY : TINT}
      count={left.length}
      dot="cyan"
      glow={glow}
      hollow={empty}
      id="b-out"
      title="Out now"
    >
      <SwapIn className={LANE_BODY} swapKey={swapKey}>
        {body}
      </SwapIn>
    </Lane>
  );
}
