import { Ghost, TextLine } from '@/components/ui/ghost/ghosts';
import { moonGlyph, sunGlyph } from '@/components/ui/icon/glyphs';
import MetaItem from '@/components/ui/meta/MetaItem';
import MetaRow from '@/components/ui/meta/MetaRow';
import cn from '@/lib/cn';
import { getWhen, isUnavailable } from '@/lib/stats/loaders';
import StatsUnavailable from '../../../_components/StatsUnavailable';
import type { SectionProps } from '../types';
import Lane, { LaneGhost } from '../ui/Lane';
import Bars from './Bars';
import {
  bulkNote,
  daytimeText,
  hourRange,
  nightShareText,
  peakText,
  WEEKDAY_NAMES,
} from './model';

const HOUR_AXIS = ['00', '06', '12', '18', '23'] as const;
const WEEKDAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;
const CAPTION = 'text-caption text-white/60';
const HOUR_CAPTION = cn(CAPTION, 'mt-2 flex justify-between tabular-nums');
const WEEKDAY_CAPTION = cn(CAPTION, 'mt-2 flex gap-2');

/**
 * "When {name} watches": the busiest weekday and hour as a headline, the
 * share after 8 pm and where the daytime watching falls, the 24 hour bars and
 * the 7 weekday bars (the peak white), and a note on bulk marks left out.
 * The phone keeps the headline and the hour bars only.
 */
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

/** Each hour bar's tooltip: "9 pm – 10 pm" */
const HOUR_TIPS = Array.from({ length: 24 }, (_, hour) => hourRange(hour));

/**
 * The lane's height: padding 36, head 24, headline block 56, the 88px hour
 * bars with their axis (8 + 20), a 4px spacer, the 48px weekday bars with
 * letters and the note, all 16px apart (444px). On a phone the headline, 72px
 * bars and the axis (232px).
 */
export function WhenWatchesSkeleton() {
  const title = (
    <span className="flex items-center gap-1.5">
      When <TextLine className="text-title-3" width="w-14" /> watches
    </span>
  );
  return (
    <LaneGhost className="h-[406px] max-md:h-[214px]" title={title}>
      <TextLine bar="h-5" className="text-title-2" width="w-48" />
      <TextLine className="text-meta" width="w-56" />
      <Ghost className="min-h-0 flex-1 rounded-6" />
      <TextLine className="text-caption" width="w-2/3" />
    </LaneGhost>
  );
}
