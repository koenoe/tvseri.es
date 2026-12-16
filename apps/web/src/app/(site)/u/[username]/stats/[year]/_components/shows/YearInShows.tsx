import { Ghost, PULSE, TextLine } from '@/components/ui/ghost/ghosts';
import SectionHead from '@/components/ui/section/SectionHead';
import { isUnavailable } from '@/lib/cache/unavailable';
import cn from '@/lib/cn';
import { getStatsClock } from '@/lib/stats/clock';
import { getFinished, getShows } from '@/lib/stats/loaders';
import {
  buildTimeline,
  DESKTOP_ROW_PX,
  endReference,
  openingQuarter,
  PHONE_ROWS,
  TOP_ROWS,
} from '@/lib/stats/showsModel';
import StatsUnavailable from '../../../_components/StatsUnavailable';
import type { SectionProps } from '../types';
import TimelineBoard from './TimelineBoard';

/** The rules (finished, still watching, top 20) live in `model.ts`. */
export default async function YearInShows({ state, user, year }: SectionProps) {
  const [shows, finished, clock] = await Promise.all([
    getShows(user.id, year),
    getFinished(user.id, year),
    getStatsClock(year),
  ]);
  if (isUnavailable(shows)) {
    return (
      <StatsUnavailable
        placeholder={<YearInShowsSkeleton />}
        title={'The year in series'}
      />
    );
  }
  if (shows.shows.length === 0) {
    return null;
  }
  const finishedIds = new Set(
    isUnavailable(finished) ? [] : finished.shows.map((show) => show.id),
  );
  const reference = endReference(shows.shows, year, state);
  const timeline = buildTimeline(shows.shows, finishedIds, year, reference);
  const opening = openingQuarter(year, state, clock.currentWeek);
  return (
    <TimelineBoard
      moreEpisodes={timeline.moreEpisodes}
      moreShows={timeline.moreShows}
      opening={opening}
      rows={timeline.rows}
      total={timeline.total}
      year={year}
    />
  );
}

const TIMELINE_ROWS = Array.from({ length: TOP_ROWS }, (_, n) => n);
const PHONE_GHOST_ROWS = TIMELINE_ROWS.slice(0, PHONE_ROWS);

/**
 * Desktop: the board's 18px top, the month axis (20 + 10), its top rows, the
 * legend (14 + 20 + 2), the footer (16 + the 24px link) and the 14px bottom.
 */
const TIMELINE_GHOST_STYLE = {
  height:
    18 + (20 + 10) + TOP_ROWS * DESKTOP_ROW_PX + (14 + 20 + 2) + (16 + 24) + 14,
};
const TIMELINE_GHOST = cn(
  'hidden flex-col gap-2 overflow-hidden rounded-16 bg-black/22 p-[18px] md:flex',
  PULSE,
);

/**
 * A phone: 14px padding, the overview (6 + 62 + 6, then 6) and the quarter
 * switch (6 + 36), the 12px gap, the months (20) and its rows of 56, the
 * legend (12 + 24) and the footer (4 + 20).
 */
const PHONE_GHOST_STYLE = {
  height:
    2 * 14 +
    (6 + 62 + 6 + 6) +
    (6 + 36) +
    12 +
    20 +
    PHONE_ROWS * 56 +
    (12 + 24) +
    (4 + 20),
};
const PHONE_GHOST = cn(
  'flex flex-col overflow-hidden rounded-16 bg-black/22 px-3 py-3.5 md:hidden',
  PULSE,
);

const LINK_GHOST = cn('hidden h-[38px] w-[248px] rounded-10 md:block', PULSE);

function PhoneRowGhost() {
  return (
    <span className="flex h-14 shrink-0 flex-col gap-0.5 py-[7px]">
      <TextLine className="text-body-sm" width="w-32" />
      <span className="flex h-4 items-center">
        <Ghost className="h-1.5 w-2/3 rounded-[3px]" />
      </span>
    </span>
  );
}

export function YearInShowsSkeleton() {
  return (
    <section
      aria-busy
      aria-label="The year in series"
      className="flex min-w-0 flex-col gap-6"
    >
      <SectionHead
        id="year-in-shows-skeleton"
        link={<Ghost className={LINK_GHOST} />}
        title="The year in series"
      />
      <div className="h-[38px] md:hidden" />
      <div className={TIMELINE_GHOST} style={TIMELINE_GHOST_STYLE}>
        <TextLine className="text-caption" width="w-full" />
        {TIMELINE_ROWS.map((row) => (
          <span className="flex h-5 shrink-0 items-center gap-4" key={row}>
            <TextLine className="w-28 shrink-0 text-caption" width="w-24" />
            <Ghost className="h-1 flex-1 rounded-2" />
          </span>
        ))}
      </div>
      <div className={PHONE_GHOST} style={PHONE_GHOST_STYLE}>
        <Ghost className="mt-1.5 h-[62px] shrink-0 rounded-6" />
        <Ghost className="mt-3 h-9 shrink-0 rounded-10" />
        <TextLine className="mt-3 shrink-0 text-caption" width="w-full" />
        {PHONE_GHOST_ROWS.map((row) => (
          <PhoneRowGhost key={row} />
        ))}
      </div>
    </section>
  );
}
