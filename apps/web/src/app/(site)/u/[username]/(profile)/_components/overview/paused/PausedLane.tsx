'use client';

import { useState } from 'react';
import SwapIn from '@/components/motion/SwapIn';
import { pauseCircleGlyph } from '@/components/ui/icon/glyphs';
import { HEAD_LINK } from '@/components/ui/link/headLink';
import cn from '@/lib/cn';
import { useSeriesViews, useSetAsideShows } from '@/lib/marking/hooks';
import CappedRows from '../../blocks/CappedRows';
import EmptyState from '../../blocks/EmptyState';
import Lane, { LANE_BODY } from '../../blocks/Lane';
import { LANE_CAPS } from '../../blocks/laneCaps';
import { focusLaneHeading } from '../../blocks/rowFocus';
import useSettledEmpty from '../../blocks/useSettledEmpty';
import PausedRow, { type PausedRowView } from './PausedRow';
import { watchedSince, withoutAnswered } from './pausedCopy';
import {
  PAUSED_QUESTION,
  PAUSED_QUESTION_CLASS,
  PAUSED_ROWS,
} from './pausedLayout';
import usePausedAnswers from './usePausedAnswers';

const STOP_ALL = cn(HEAD_LINK, 'shrink-0 cursor-pointer');

const LANE_ID = 'paused';

/**
 * Paused: not watched in over 3 months. Still watching? Snooze (back in 3
 * months) or Stop watching per series, or Stop all. An answered row folds
 * out without waiting for the API (the owner's choice: the rows under it
 * close up rather than jump); if
 * the API refuses, it comes back with an error toast. A show watched since
 * in this tab (`watchedSince`) folds out too. Stop all sweeps the rows out
 * one after another with one Undo, and "Nothing paused" rises in once the
 * last has gone.
 */
export default function PausedLane({
  emptyLine,
  rows,
}: Readonly<{ emptyLine: string; rows: ReadonlyArray<PausedRowView> }>) {
  const { answered, snooze, stopAll: stopShows } = usePausedAnswers();
  const setAside = useSetAsideShows(rows);
  const views = useSeriesViews(rows);
  const [sweeping, setSweeping] = useState(false);
  // a show stopped (or waiting for the full season) anywhere in the tab
  // leaves too, as does
  // one watched since (a mark from Almost done, the Remote, the show page)
  const resumed = new Set(
    rows.flatMap((row, index) =>
      watchedSince(views[index], row.lastWatchedAt) ? [row.seriesId] : [],
    ),
  );
  const left = withoutAnswered(rows, answered).filter(
    (row) => !setAside.has(row.seriesId) && !resumed.has(row.seriesId),
  );
  const { empty, onSettled } = useSettledEmpty(left.length);
  const settled = () => {
    setSweeping(false);
    onSettled();
  };
  const stopAll = () => {
    setSweeping(true);
    const taken = stopShows(left.map((row) => row.seriesId));
    // Stop all goes with the last rows: focus waits on the lane's heading
    if (taken.length === left.length) {
      focusLaneHeading(document.getElementById(LANE_ID));
    }
  };
  const link =
    left.length > 0 ? (
      <button className={STOP_ALL} onClick={stopAll} type="button">
        Stop all
      </button>
    ) : null;
  const pausedRows = left.map((row) => (
    <PausedRow key={row.seriesId} onSnooze={snooze} row={row} />
  ));
  const body = empty ? (
    <EmptyState
      glyph={pauseCircleGlyph}
      sub={emptyLine}
      title="Nothing paused"
    />
  ) : (
    <>
      <p className={PAUSED_QUESTION_CLASS}>{PAUSED_QUESTION}</p>
      <CappedRows
        cap={LANE_CAPS.paused}
        className={PAUSED_ROWS}
        equalRows
        gap="2.5"
        onSettled={settled}
        rows={pausedRows}
        sweeping={sweeping}
      />
    </>
  );
  const swapKey = empty ? 'empty' : 'rows';
  return (
    <Lane
      count={left.length}
      dot="white"
      hollow={empty}
      id={LANE_ID}
      link={link}
      title="Paused"
    >
      <SwapIn className={LANE_BODY} swapKey={swapKey}>
        {body}
      </SwapIn>
    </Lane>
  );
}
