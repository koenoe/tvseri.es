'use client';

import type { Page, StatsYears, WatchSource } from '@tvseri.es/schemas';
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import InfiniteScroll from '@/components/ui/pagination/InfiniteScroll';
import PaginationNotice from '@/components/ui/pagination/PaginationNotice';
import cn from '@/lib/cn';
import type { CameFrom } from '@/lib/profile/cameFrom';
import { type MonthKey, monthLine, type ThisWeek } from '@/lib/profile/diary';
import type { DiaryItem } from '@/lib/profile/views';
import profilePath from '@/lib/routing/profilePath';
import LoadAbove from '../../_components/blocks/LoadAbove';
import { isJumping, setJumping, useJumping } from '../_lib/activeMonth';
import { filterZero } from '../_lib/filterZero';
import type { NewAtOpen } from '../_lib/newAtOpen';
import useActiveMonthTracker from '../_lib/useActiveMonthTracker';
import useDiary from '../_lib/useDiary';
import { scrollToDiaryTop } from '../_lib/useDiaryJump';
import CameFromSheet, { CameFromButton } from './CameFromSheet';
import DiaryEnd from './DiaryEnd';
import { FilterStatus, FilterZero } from './DiaryFilter';
import DiaryMonth from './DiaryMonth';
import JumpSheet, { JumpButton } from './JumpSheet';
import MonthHeader from './MonthHeader';
import useRowRenderer from './useRowRenderer';

/**
 * The History diary: months with their headers, days, one row per show per
 * day; 100 episodes a read as you scroll; after a jump, "Newer" above. The owner's rows carry the Remote (always shown); a
 * visitor's carry "New to you" and + once per show new to them. A jump
 * fades the list out (120ms) until the new one lands, then scrolls to its
 * top. Phones get Jump in each month header (the sheet). Each month has
 * its own Motion renderer, armed on first touch (`diaryMotion`).
 */
export default function Diary({
  cameFrom,
  first,
  from,
  month,
  newAtOpen,
  owner,
  timeZone,
  total,
  undated,
  username,
  week,
  years,
}: Readonly<{
  /** Came from's list: null when there's nothing to pick between */
  cameFrom: CameFrom | null;
  first: Page<DiaryItem> & Readonly<{ newer?: number | null }>;
  /** `?from=`: only that source's watches */
  from: WatchSource | null;
  month: MonthKey | null;
  /** A visitor's: the first page's shows new to them, read on the server */
  newAtOpen: NewAtOpen | null;
  owner: boolean;
  /** The owner's zone: the days and months are local days in it */
  timeZone: string;
  /** The picked source's episodes, for the line over the diary */
  total: Readonly<{ count: number; noun: string }> | null;
  /** Where the undated episodes are (`undatedLine`), said at the true end */
  undated: string | null;
  username: string;
  week: ThisWeek | null;
  years: StatsYears['years'] | null;
}>) {
  const listRef = useRef<HTMLDivElement>(null);
  const diary = useDiary({
    first,
    from,
    listRef,
    month,
    timeZone,
    username,
    years,
  });
  const { months } = diary;
  const jumping = useJumping();
  useActiveMonthTracker(listRef, months);

  // A jump's list landed (a new first page): to its top, and show it. Only
  // a jump's: a tab press, Back or Forward also bring a new first page
  // when the diary was kept from an earlier visit (the router hides a left
  // page and shows it again), and those keep their own place (the top,
  // or the browser's restored offset).
  const [seenFirst, setSeenFirst] = useState(first);
  useLayoutEffect(() => {
    if (seenFirst !== first) {
      setSeenFirst(first);
      if (isJumping()) {
        scrollToDiaryTop();
      }
    }
    setJumping(false);
  }, [first, seenFirst]);

  const [sheet, setSheet] = useState(false);
  const openSheet = useCallback(() => setSheet(true), []);
  const [sources, setSources] = useState(false);
  const openSources = useCallback(() => setSources(true), []);
  const hasCameFrom = cameFrom !== null;
  // below `lg` each month header carries Came from (two sources or more) and Jump
  const pills = useMemo(
    () => (
      <>
        {hasCameFrom ? (
          <CameFromButton from={from} onOpen={openSources} />
        ) : null}
        <JumpButton onOpen={openSheet} />
      </>
    ),
    [from, hasCameFrom, openSheet, openSources],
  );

  const { newRows, renderRow } = useRowRenderer(owner, months, newAtOpen);
  const basePath = profilePath(username, 'history');
  const classes = cn(
    'transition-opacity duration-[120ms]',
    jumping && 'opacity-0',
  );
  const loadingNewer = diary.beforeStatus === 'loading';
  const zero = filterZero({
    first: months[0]?.key ?? null,
    from,
    month,
    newer: first.newer,
    timeZone,
  });
  const zeroLine = zero?.month
    ? monthLine(zero.month.key, years ?? undefined, 0)
    : '';

  return (
    <>
      <div className={classes} data-diary ref={listRef}>
        {from ? (
          <FilterStatus basePath={basePath} from={from} total={total} />
        ) : null}
        {diary.newer ? (
          <LoadAbove
            busy={loadingNewer}
            className="mb-2"
            onLoad={diary.newer.load}
          >
            Newer: {diary.newer.title}
          </LoadAbove>
        ) : null}
        {from && zero ? (
          <section aria-label={zero.month?.title}>
            {zero.month ? (
              <MonthHeader
                action={pills}
                line={zeroLine}
                title={zero.month.title}
              />
            ) : null}
            <FilterZero
              basePath={basePath}
              from={from}
              month={zero.month}
              next={zero.next}
            />
          </section>
        ) : null}
        <InfiniteScroll hasMore={diary.canLoadMore} loadMore={diary.loadMore}>
          {months.map((entry) => {
            const monthNew = newRows.get(entry.key);
            const skippable = month === null || entry.key <= month;
            return (
              <DiaryMonth
                jump={pills}
                key={entry.key}
                month={entry}
                newRows={monthNew}
                renderRow={renderRow}
                skippable={skippable}
              />
            );
          })}
        </InfiniteScroll>
        <PaginationNotice onRetry={diary.loadMore} status={diary.status} />
        <DiaryEnd more={diary.canLoadMore} undated={undated} />
      </div>
      {cameFrom ? (
        <CameFromSheet
          basePath={basePath}
          from={from}
          list={cameFrom}
          onOpenChange={setSources}
          open={sources}
        />
      ) : null}
      <JumpSheet
        basePath={basePath}
        from={from}
        index={diary.index}
        onOpenChange={setSheet}
        open={sheet}
        week={week}
      />
    </>
  );
}
