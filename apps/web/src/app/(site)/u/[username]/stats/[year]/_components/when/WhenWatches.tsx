import { Ghost, TextLine } from '@/components/ui/ghost/ghosts';
import { moonGlyph, sunGlyph } from '@/components/ui/icon/glyphs';
import MetaItem from '@/components/ui/meta/MetaItem';
import MetaRow from '@/components/ui/meta/MetaRow';
import { isUnavailable } from '@/lib/cache/unavailable';
import cn from '@/lib/cn';
import { getWhen } from '@/lib/stats/loaders';
import {
  bulkNote,
  daytimeText,
  hourRange,
  nightShareText,
  peakText,
  WEEKDAY_NAMES,
} from '@/lib/stats/whenModel';
import StatsUnavailable from '../../../_components/StatsUnavailable';
import type { SectionProps } from '../types';
import Lane, { LaneGhost } from '../ui/Lane';
import { ghostHeight, laneHeight, lanePhoneHeight } from '../ui/laneSize';
import Bars from './Bars';

const HOUR_AXIS = ['00', '06', '12', '18', '23'] as const;
const WEEKDAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;
const CAPTION = 'text-caption text-white/60';
const HOUR_CAPTION = cn(CAPTION, 'mt-2 flex justify-between tabular-nums');
const WEEKDAY_CAPTION = cn(CAPTION, 'mt-2 flex gap-2');

/** The phone keeps the headline and the hour bars only. */
export default async function WhenWatches({ user, year }: SectionProps) {
  const when = await getWhen(user.id, year);
  const title = `When ${user.username} watches`;
  if (isUnavailable(when)) {
    return (
      <StatsUnavailable placeholder={<WhenWatchesSkeleton />} title={title} />
    );
  }
  const peak = peakText(when.weekdays, when.hours);
  if (!peak) {
    return null;
  }
  const note = bulkNote(when.bulkExcluded, when.timeUnknown);
  return (
    <Lane className="max-md:p-4" id="when-title" title={title}>
      <div className="flex flex-col gap-2">
        <span className="text-title-2">{peak}</span>
        <MetaRow className="max-md:hidden">
          <MetaItem icon={moonGlyph}>{nightShareText(when.hours)}</MetaItem>
          <MetaItem icon={sunGlyph}>{daytimeText(when.daytime)}</MetaItem>
        </MetaRow>
      </div>
      <Bars
        className="h-[72px] gap-[3px] [--bar-h:72px] md:h-[88px] md:gap-1 md:[--bar-h:88px]"
        label="Episodes by hour of day"
        tips={HOUR_TIPS}
        values={when.hours}
      />
      <div className={HOUR_CAPTION}>
        {HOUR_AXIS.map((hour) => (
          <span key={hour}>{hour}</span>
        ))}
      </div>
      <div className="hidden md:contents">
        <div className="h-1" />
        <Bars
          className="h-12 gap-2 [--bar-h:48px]"
          label="Episodes by day of the week"
          tips={WEEKDAY_NAMES}
          values={when.weekdays}
        />
        <div className={WEEKDAY_CAPTION}>
          {WEEKDAY_LETTERS.map((letter, index) => (
            <span className="flex-1 text-center" key={WEEKDAY_NAMES[index]}>
              {letter}
            </span>
          ))}
        </div>
        {note ? <span className={CAPTION}>{note}</span> : null}
      </div>
    </Lane>
  );
}

const HOUR_TIPS = Array.from({ length: 24 }, (_, hour) => hourRange(hour));

/**
 * The block's parts, as its classes draw them: the headline (title-2, then
 * the 20px meta row 8px under it on desktop), the hour bars (88, 72 on a
 * phone), an axis (8 + its 20px caption), the 4px spacer, the 48px weekday
 * bars and the note's caption line, which most years have.
 */
const PART = {
  axis: 8 + 20,
  headline: 32 + 8 + 20,
  headlinePhone: 28,
  hourBars: 88,
  hourBarsPhone: 72,
  note: 20,
  spacer: 4,
  weekdayBars: 48,
} as const;

const GHOST_HEIGHT = ghostHeight(
  laneHeight([
    PART.headline,
    PART.hourBars,
    PART.axis,
    PART.spacer,
    PART.weekdayBars,
    PART.axis,
    PART.note,
  ]),
  lanePhoneHeight([PART.headlinePhone, PART.hourBarsPhone, PART.axis]),
);

export function WhenWatchesSkeleton() {
  const title = (
    <span className="flex items-center gap-1.5">
      When <TextLine className="text-title-3" width="w-14" /> watches
    </span>
  );
  return (
    <LaneGhost height={GHOST_HEIGHT} title={title}>
      <TextLine bar="h-5" className="text-title-2" width="w-48" />
      <TextLine className="text-meta" width="w-56" />
      <Ghost className="min-h-0 flex-1 rounded-6" />
      <TextLine className="text-caption" width="w-2/3" />
    </LaneGhost>
  );
}
