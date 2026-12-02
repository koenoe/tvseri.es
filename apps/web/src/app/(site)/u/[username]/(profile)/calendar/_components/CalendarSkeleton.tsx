import { Ghost, PULSE, TextLine } from '@/components/ui/ghost/ghosts';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';

import { ShowAllGhost } from '../../_components/blocks/LaneGhost';
import SubpageHeader, {
  SubpageCountGhost,
} from '../../_components/subpage/SubpageHeader';
import {
  ARROW_BUTTON,
  CALENDAR_PAGE,
  DAY_CELL,
  DOT_DATE,
  MONTH_HEAD,
  MONTH_NAME,
  MONTH_NAV,
  MONTH_PANEL,
  MONTH_SUMMARY,
  MONTH_TITLE,
  NO_DATE_FOLD,
  NO_DATE_LINES,
  NO_DATE_PANEL,
  NO_DATE_TILE,
  NO_DATE_TILES,
  TODAY_BUTTON,
  WEEK_ROW,
  WEEKS,
} from './calendarStyles';
import Legend from './Legend';
import WeekdayRow from './WeekdayRow';

const COUNT = <SubpageCountGhost width="w-44" />;

/** A day: on desktop the tile and its number, on a phone the date's circle; no posters or marks */
const NUMBER = cn(
  'absolute top-2.5 left-2.5 h-3.5 w-4 rounded-4 max-md:hidden',
  GHOST_FILL,
);
const DATE = cn(DOT_DATE, GHOST_FILL, 'opacity-60 md:hidden');

/** Today and ‹ ›, in the boxes the real buttons take */
const TODAY = cn(TODAY_BUTTON, 'w-[66px]');
const ARROW = cn(ARROW_BUTTON, 'rounded-10');

const CELLS = Array.from({ length: 6 }, (_, row) =>
  Array.from({ length: 7 }, (_, column) => row * 7 + column),
);

function MonthGhost() {
  return (
    <div className="relative" data-placeholder="calendar-month">
      <div className={MONTH_PANEL}>
        <div className={MONTH_HEAD}>
          <div className={MONTH_TITLE}>
            <div className="flex flex-col gap-1">
              <TextLine bar="h-7" className={MONTH_NAME} width="w-52" />
              <TextLine className={MONTH_SUMMARY} width="w-64" />
            </div>
          </div>
          <div className={MONTH_NAV}>
            <Ghost className={TODAY} />
            <Ghost className={ARROW} />
            <Ghost className={ARROW} />
          </div>
        </div>
        <div className={WEEKS}>
          <WeekdayRow />
          <div className={WEEKS}>
            {CELLS.map((week) => (
              <div className={WEEK_ROW} key={week[0]}>
                {week.map((cell) => (
                  <span className={DAY_CELL} key={cell}>
                    <span className={NUMBER} />
                    <span className={DATE} />
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
        <Legend />
      </div>
    </div>
  );
}

/** A tile's three lines, filling the tile */
const GHOST_LINES = cn(NO_DATE_LINES, 'flex-1');

function TileGhost() {
  return (
    <span className={NO_DATE_TILE}>
      <Ghost className="h-[60px] w-10 shrink-0 rounded-6" />
      <span className={GHOST_LINES}>
        <TextLine className="text-body-sm leading-[22px]" width="w-28" />
        <TextLine className="text-caption leading-[18px]" width="w-24" />
        <TextLine className="text-caption leading-[18px]" width="w-28" />
      </span>
    </span>
  );
}

function RuleGhost() {
  return (
    <span className="flex h-5 items-center gap-2.5 px-0.5">
      <TextLine className="text-overline" width="w-36" />
      <i className="h-px flex-1 bg-white/10" />
    </span>
  );
}

/** A phone opens each group on two tiles */
const GHOST_TILES = cn(NO_DATE_TILES, 'max-md:[&>*:nth-child(n+3)]:hidden');

const tiles = (count: number) =>
  Array.from({ length: count }, (_, index) => <TileGhost key={index} />);

/** No date yet: a group of three, then the first five and the foot (two and two on a phone) */
function NoDateGhost() {
  return (
    <div className={NO_DATE_PANEL}>
      <div className="flex flex-wrap items-center gap-2.5">
        <TextLine className="text-title-3" width="w-28" />
        <Ghost className="h-5.5 w-7 rounded-full" />
        <TextLine
          className="ml-auto text-caption max-md:ml-0 max-md:w-full"
          width="w-72"
        />
      </div>
      <div className="flex flex-col gap-3">
        <RuleGhost />
        <div className={GHOST_TILES}>{tiles(3)}</div>
        <RuleGhost />
        <div className={NO_DATE_FOLD}>
          <div className={GHOST_TILES}>{tiles(5)}</div>
          <ShowAllGhost />
        </div>
      </div>
    </div>
  );
}

/**
 * The calendar before it streams in, drawn from nothing but its shape: the
 * header, the month panel (its heading and buttons as ghosts, the weekday
 * names real, the 42 days as empty cells, on a phone dates without tiles,
 * the legend) and No date yet's
 * ghost. Six weeks always, so the month lands without a shift.
 */
export default function CalendarSkeleton() {
  return (
    <div
      aria-hidden="true"
      className={CALENDAR_PAGE}
      data-placeholder="calendar"
    >
      <SubpageHeader className="max-md:hidden" count={COUNT} title="Calendar" />
      <div className={PULSE}>
        <MonthGhost />
      </div>
      <div className={PULSE}>
        <NoDateGhost />
      </div>
    </div>
  );
}
