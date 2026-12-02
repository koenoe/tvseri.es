'use client';

import { AnimatePresence } from 'motion/react';
import { useId, useMemo, useRef } from 'react';

import FoldPresence from '@/components/motion/FoldPresence';
import { PHONE } from '@/lib/media/breakpoints';
import useMediaQuery from '@/lib/media/useMediaQuery';

import { addMonths } from '../_lib/calendarDates';
import {
  buildCalendar,
  type CalendarData,
  coversMonth,
  datedFrom,
  monthHasHeld,
  monthSummary,
  todayName,
} from '../_lib/calendarModel';
import { useCalendarNav } from '../_lib/useCalendarNav';
import { MONTH_PANEL } from './calendarStyles';
import DayOverlay from './DayOverlay';
import DaySheet from './DaySheet';
import EmptyMonth from './EmptyMonth';
import Legend from './Legend';
import MonthGrid from './MonthGrid';
import MonthHeader from './MonthHeader';

/**
 * The empty-month banner folds in and out (`FoldPresence`) with the
 * panel's gap under it, so the grid glides down instead of jumping while
 * it slides: its box takes over the gap, so the gap folds too
 */
const BANNER_BOX = '-mb-4.5 max-md:-mb-3';
const BANNER_GAP = 'mb-4.5 max-md:mb-3';

/**
 * The calendar: one month at a time (from the URL), its grid, and the open
 * day: a popover on its cell from md up, a bottom sheet on a phone. Every
 * month comes with the page's one read, so ‹ › switch on the client.
 */
export default function CalendarView({
  data,
  noDateYet,
  now,
  path,
}: Readonly<{
  data: CalendarData;
  /** How many shows wait under the grid without a date */
  noDateYet: number;
  now: number;
  /** The calendar's own path, whose `?month=` and `?day=` it follows */
  path: string;
}>) {
  const calendar = useMemo(() => buildCalendar(data), [data]);
  const nav = useCalendarNav(calendar, path);
  const { month, openIso } = nav;
  const phone = useMediaQuery(PHONE);
  // one per month, as the summary's: the leaving month keeps its own while it slides out
  const headingBase = useId();
  const summaryBase = useId();
  const headingId = `${headingBase}${month}`;
  const summaryId = `${summaryBase}${month}`;
  const stage = useRef<HTMLDivElement>(null);

  const sheetDay =
    phone && openIso ? (calendar.days.get(openIso) ?? null) : null;
  const closeSheet = () => nav.close(false);
  const summary = monthSummary(data, month);
  const canPrevious = coversMonth(calendar, addMonths(month, -1));
  const canNext = coversMonth(calendar, addMonths(month, 1));
  const emptyAhead = !datedFrom(calendar, month);
  const todayLabel = todayName(calendar);
  const held = monthHasHeld(calendar, month);

  return (
    <>
      <div className="relative" data-slot="calendar-month" ref={stage}>
        <section aria-label="Calendar" className={MONTH_PANEL}>
          <MonthHeader
            canNext={canNext}
            canPrevious={canPrevious}
            direction={nav.direction}
            headingId={headingId}
            month={month}
            onMonth={nav.onMonth}
            onToday={nav.onToday}
            summary={summary}
            summaryId={summaryId}
            todayLabel={todayLabel}
          />
          <AnimatePresence initial={false}>
            {emptyAhead ? (
              <FoldPresence className={BANNER_BOX} key="empty">
                <div className={BANNER_GAP}>
                  <EmptyMonth month={month} noDateYet={noDateYet} />
                </div>
              </FoldPresence>
            ) : null}
          </AnimatePresence>
          <MonthGrid
            calendar={calendar}
            claimFocus={nav.claimFocus}
            describedBy={summaryId}
            direction={nav.direction}
            flash={nav.flash}
            focusDay={nav.focusDay}
            labelledBy={headingId}
            month={month}
            onFocusDay={nav.onFocusDay}
            onPick={nav.onPick}
            openDay={openIso}
            pulse={!nav.moved}
          />
          <Legend held={held} />
        </section>
        <DayOverlay
          afterSlide={nav.afterSlide}
          calendar={calendar}
          month={month}
          now={now}
          onClose={nav.close}
          onPick={nav.onPick}
          openIso={openIso}
          stage={stage}
        />
      </div>
      <DaySheet day={sheetDay} now={now} onClose={closeSheet} />
    </>
  );
}
