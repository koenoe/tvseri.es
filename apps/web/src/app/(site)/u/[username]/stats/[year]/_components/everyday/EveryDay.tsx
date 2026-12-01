import { Ghost, TextLine } from '@/components/ui/ghost/ghosts';
import { bingeGlyph, eyeGlyph, moonGlyph } from '@/components/ui/icon/glyphs';
import MetaItem from '@/components/ui/meta/MetaItem';
import MetaRow from '@/components/ui/meta/MetaRow';

import { getDaily, isUnavailable } from '@/lib/stats/loaders';
import StatsUnavailable from '../../../_components/StatsUnavailable';
import type { SectionProps } from '../types';
import Lane, { LaneGhost } from '../ui/Lane';
import DayHeatmaps from './heatmap';
import {
  busiestDayText,
  busiestWeekText,
  dayCounts,
  STEP_FILLS,
  streakText,
} from './model';
import YearFrame, { GAP, PITCH } from './YearFrame';

/**
 * "Every day": the active-days
 * count and a Less/More legend over a heatmap of the year, then the streak,
 * the busiest day and the busiest week. Desktop draws the year as 53 week
 * columns with month labels; the phone draws twelve small months.
 */
export default async function EveryDay({ user, year }: SectionProps) {
  const daily = await getDaily(user.id, year);
  if (isUnavailable(daily)) {
    return (
      <StatsUnavailable
        placeholder={<EveryDaySkeleton />}
        title={'Every day'}
      />
    );
  }
  if (daily.activeDays === 0) {
    return null;
  }
  const counts = dayCounts(year, daily.days);
  const streak = streakText(daily.longestStreak, year);
  const busiestDay = busiestDayText(daily.busiestDay);
  const busiestWeek = busiestWeekText(daily.busiestWeek);
  return (
    <Lane
      aside={LEGEND}
      badge={daily.activeDays}
      className="max-md:p-4"
      id="every-day-title"
      title="Every day"
    >
      <DayHeatmaps counts={counts} username={user.username} year={year} />
      {/* one line: where the column is narrower than the three facts
          (596px beside the sidebar at 1024), the last drop whole */}
      <MetaRow className="max-md:hidden" fit="drop">
        <MetaItem icon={bingeGlyph}>{streak}</MetaItem>
        <MetaItem icon={moonGlyph}>{busiestDay}</MetaItem>
        <MetaItem icon={eyeGlyph}>{busiestWeek}</MetaItem>
      </MetaRow>
      <div className="flex flex-col gap-2 md:hidden">
        <MetaRow>
          <MetaItem icon={bingeGlyph}>{streak}</MetaItem>
        </MetaRow>
        <MetaRow>
          <MetaItem icon={eyeGlyph}>{busiestWeek}</MetaItem>
        </MetaRow>
      </div>
    </Lane>
  );
}

/** "Less ▢▢▢▢▢ More", desktop only */
function Legend() {
  return (
    <span className="ml-auto inline-flex items-center gap-[3px] text-caption text-white/60 max-md:hidden">
      Less
      {STEP_FILLS.map((fill) => (
        <i
          className="block size-2.5 rounded-[3px]"
          key={fill}
          style={{ background: fill }}
        />
      ))}
      More
    </span>
  );
}

/** The legend to the right of the name and the count */
const LEGEND = <Legend />;

/** The drawing's height: seven days, Monday to Sunday */
const DRAWING_HEIGHT = 7 * PITCH - GAP;
/**
 * The weeks a year spans (54 only in a leap year that starts on a Sunday,
 * 2040 next): the skeleton's drawing, which can't know the year
 */
const USUAL_WEEKS = 53;

/** The skeleton's drawing: the year's squares as one block */
const drawingGhostStyle = {
  height: DRAWING_HEIGHT,
  width: USUAL_WEEKS * PITCH - GAP,
};

/**
 * The block while it streams. Desktop: the heatmap's own frame (the same
 * sideways scroller at the year's width, so a scrollbar takes the same room)
 * with a bar for the months and a block for the squares, then the meta row.
 * A phone: the twelve months (four rows of up to six weeks) and two meta
 * rows, 598px with the card's padding.
 */
export function EveryDaySkeleton() {
  return (
    <LaneGhost className="max-md:h-[598px]" title="Every day">
      <YearFrame
        columns={USUAL_WEEKS}
        drawing={
          <Ghost className="shrink-0 rounded-6" style={drawingGhostStyle} />
        }
        months={
          <Ghost className="absolute inset-x-0 top-[3px] h-3 rounded-4" />
        }
        weekdays={null}
      />
      <TextLine className="text-caption md:hidden" width="w-full" />
      <Ghost className="min-h-0 flex-1 rounded-6 md:hidden" />
      <TextLine className="text-meta" width="w-3/4" />
    </LaneGhost>
  );
}
