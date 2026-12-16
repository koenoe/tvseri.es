import { Ghost, TextLine } from '@/components/ui/ghost/ghosts';
import { bingeGlyph, eyeGlyph, moonGlyph } from '@/components/ui/icon/glyphs';
import MetaItem from '@/components/ui/meta/MetaItem';
import MetaRow from '@/components/ui/meta/MetaRow';
import { isUnavailable } from '@/lib/cache/unavailable';
import cn from '@/lib/cn';
import {
  busiestDayText,
  busiestWeekText,
  dayCounts,
  STEP_FILLS,
  streakText,
} from '@/lib/stats/everydayModel';
import { getDaily } from '@/lib/stats/loaders';
import StatsUnavailable from '../../../_components/StatsUnavailable';
import type { SectionProps } from '../types';
import Lane, { LaneGhost } from '../ui/Lane';
import DayHeatmaps from './heatmap';
import {
  MONTH_COLUMN,
  MONTH_FIT,
  MONTHS_FRAME,
  MONTHS_GRID,
} from './phoneMonths';
import YearFrame, { GAP, PITCH } from './YearFrame';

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

const LEGEND = <Legend />;

const DRAWING_HEIGHT = 7 * PITCH - GAP;
/**
 * The weeks a year spans (54 only in a leap year that starts on a Sunday,
 * 2040 next): the skeleton's drawing, which can't know the year
 */
const USUAL_WEEKS = 53;

const drawingGhostStyle = {
  height: DRAWING_HEIGHT,
  width: USUAL_WEEKS * PITCH - GAP,
};

/**
 * A phone's months while they load: the drawings' grid, each month its label
 * and its drawing's box (7 × `MONTH_ROWS` squares, every month as tall),
 * scaling with its column as the drawings do
 */
const GHOST_MONTH_BOX = cn(MONTH_FIT, 'rounded-6 aspect-[103/88]');

const GHOST_MONTHS = Array.from({ length: 12 }, (_, month) => month);

function PhoneMonthsGhost() {
  return (
    <div className={MONTHS_FRAME}>
      <div className={MONTHS_GRID}>
        {GHOST_MONTHS.map((month) => (
          <div className={MONTH_COLUMN} key={month}>
            <TextLine className="text-caption" width="w-6" />
            <Ghost className={GHOST_MONTH_BOX} />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Desktop: the heatmap's own frame (the same sideways scroller at the year's
 * width, so a scrollbar takes the same room) and the facts' line. A phone:
 * the months, then the two facts' lines.
 */
export function EveryDaySkeleton() {
  return (
    <LaneGhost className="max-md:p-4" title="Every day">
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
      <PhoneMonthsGhost />
      <TextLine className="text-meta max-md:hidden" width="w-3/4" />
      <div className="flex flex-col gap-2 md:hidden">
        <TextLine className="text-meta" width="w-3/4" />
        <TextLine className="text-meta" width="w-1/2" />
      </div>
    </LaneGhost>
  );
}
