'use client';

import type { AlmostDoneItem } from '@tvseri.es/schemas';
import { type ReactNode, useMemo } from 'react';

import SwapIn from '@/components/motion/SwapIn';
import { useSeriesViews, useSetAsideShows } from '@/lib/marking/hooks';
import type { UpNextProof } from '@/lib/marking/upNext';

import CappedRows from '../../blocks/CappedRows';
import Lane, { LANE_BODY } from '../../blocks/Lane';
import { LANE_CAPS } from '../../blocks/laneCaps';
import useSettledEmpty from '../../blocks/useSettledEmpty';
import AlmostDoneRow from './AlmostDoneRow';
import { liveAlmostDone } from './live';

/** A season near its end, with what the show's Up next item proves */
export type AlmostDoneRowView = Readonly<{
  item: AlmostDoneItem;
  proof?: UpNextProof;
}>;

/**
 * Almost done as the viewer's marks in this tab have it (`liveAlmostDone`, read
 * through the marking core as Catching up and Up next are): a finished season
 * (or a show hidden from in progress anywhere in the tab) folds out of the
 * lane, and the empty state (`empty`, the server's) rises in once the last row
 * has gone.
 */
export default function AlmostDoneLane({
  empty: emptyState,
  id,
  link,
  rows,
}: Readonly<{
  empty: ReactNode;
  id: string;
  /** "All in progress ›" (null while the Watching shelf would be empty) */
  link: ReactNode;
  rows: ReadonlyArray<AlmostDoneRowView>;
}>) {
  const items = useMemo(() => rows.map((row) => row.item), [rows]);
  const views = useSeriesViews(items);
  const setAside = useSetAsideShows(items);
  const live = useMemo(
    () =>
      rows.map((row, index) =>
        liveAlmostDone(row.item, views[index], row.proof),
      ),
    [rows, views],
  );
  const left = live.filter(
    (item): item is AlmostDoneItem =>
      item !== null && !setAside.has(item.seriesId),
  );
  const { empty, onSettled } = useSettledEmpty(left.length);
  const laneRows = left.map((item) => (
    <AlmostDoneRow item={item} key={item.seriesId} />
  ));
  const body = empty ? (
    emptyState
  ) : (
    <CappedRows
      cap={LANE_CAPS.almostDone}
      equalRows
      gap="2.5"
      onSettled={onSettled}
      rows={laneRows}
    />
  );
  const swapKey = empty ? 'empty' : 'rows';
  return (
    <Lane
      count={left.length}
      dot="cyan"
      hollow={empty}
      id={id}
      link={link}
      title="Almost done"
    >
      <SwapIn className={LANE_BODY} swapKey={swapKey}>
        {body}
      </SwapIn>
    </Lane>
  );
}
