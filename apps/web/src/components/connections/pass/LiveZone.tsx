'use client';

import type { AppConnectionCard } from '@tvseri.es/schemas';
import Link from 'next/link';

import CodeBadge from '@/components/ui/button/CodeBadge';
import { eyeGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import cn from '@/lib/cn';
import { barHeight, dayName, weekOf } from '@/lib/connections/scrobbleWeek';
import { useLoadedNow } from '@/lib/format/useLoadedNow';
import showPath from '@/lib/routing/showPath';
import { localDay } from '@/lib/viewer/dayClock';
import LocalMoment from '../LocalMoment';
import PassPoster from './PassPoster';

type LastWatched = NonNullable<AppConnectionCard['lastWatched']>;
type Week = NonNullable<AppConnectionCard['week']>;

const TALLEST = 40;
const SLOTS = [0, 1, 2, 3, 4, 5, 6] as const;

/** Its page, where it names a series */
const seriesHref = (seriesId: number | null) =>
  seriesId === null ? null : showPath(seriesId);

function LastWatchedBlock({ last }: Readonly<{ last: LastWatched }>) {
  const href = seriesHref(last.seriesId);
  const title = href ? (
    <Link className="hover:underline" href={href}>
      {last.title}
    </Link>
  ) : (
    last.title
  );
  return (
    <div className="grid grid-cols-[88px_minmax(0,1fr)] gap-x-3.5">
      <PassPoster
        className="h-33 w-22 rounded-10"
        poster={last.poster}
        sizes="88px"
        title={last.title}
      />
      <div className="flex min-w-0 flex-col justify-end pb-0.5">
        <p className="flex items-center gap-1.5 text-overline text-white/80 uppercase">
          <Icon glyph={eyeGlyph} size={13} />
          {last.heading}
        </p>
        <h4 className="mt-0.5 truncate text-title-3">{title}</h4>
        {last.code ? (
          <p className="mt-1.5 flex min-w-0 items-center gap-2 text-meta text-white/85">
            <CodeBadge code={last.code} size="meta" />
            <span className="truncate">{last.episodeTitle}</span>
          </p>
        ) : null}
        <p className="mt-0.5 text-meta text-white/80 tabular-nums">
          <LocalMoment
            at={last.at.at}
            prefix={last.at.prefix}
            style={last.at.style}
          />
        </p>
      </div>
    </div>
  );
}

/**
 * The seven days ending today on this clock: a white bar for a day with
 * plays, a dot otherwise. The server sends the marks; the days are the
 * viewer's, so the server draws the room.
 */
function WeekBarsOnPass({ marks }: Readonly<{ marks: Week['marks'] }>) {
  const now = useLoadedNow();
  const days =
    now === null
      ? null
      : weekOf(
          marks.map((watchedAt) => ({ watchedAt })),
          localDay(now),
        );
  const busiest = days ? Math.max(...days.map(({ count }) => count)) : 0;
  return (
    // Narrower days on a narrow pass, so the label and the week share one
    // line at 390 inside the page's gutter
    <ol className="grid grid-cols-[repeat(7,14px)] items-end gap-1 @min-[500px]/pass:grid-cols-[repeat(7,18px)] @min-[500px]/pass:gap-1.5">
      {SLOTS.map((slot) => {
        const day = days?.[slot];
        const height = day ? barHeight(day.count, busiest, TALLEST) : 4;
        const bar = cn(
          'block w-1 rounded-full',
          day && day.count > 0 ? 'bg-white' : 'bg-white/40',
        );
        const style = { height: day && day.count > 0 ? height : 4 };
        const letter = cn(
          'text-[11px]/3.5 font-medium',
          day?.isToday ? 'text-white' : 'text-white/60',
        );
        const label = day ? dayName(day) : undefined;
        return (
          <li
            aria-label={label}
            className="flex flex-col items-center gap-1"
            key={slot}
          >
            <i className={bar} style={style} />
            <span aria-hidden="true" className={letter}>
              {day?.letter ?? '\u00a0'}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * A live pass (`passes-spec` §1.1, live): what was last watched, then the
 * week. A pass 500 wide lays them in one row, the week at the right.
 */
export default function LiveZone({
  last,
  week,
}: Readonly<{ last: LastWatched | null; week: Week | null }>) {
  return (
    <div className="flex flex-col @min-[500px]/pass:flex-row @min-[500px]/pass:items-end @min-[500px]/pass:justify-between @min-[500px]/pass:gap-6">
      {last ? <LastWatchedBlock last={last} /> : null}
      {week ? (
        <div className="mt-5.5 flex items-end justify-between gap-3 @min-[500px]/pass:mt-0 @min-[500px]/pass:flex-col @min-[500px]/pass:gap-1.5">
          <p className="min-w-0 truncate pb-4.5 text-meta text-white/80 @min-[500px]/pass:pb-0">
            {week.title}
          </p>
          <WeekBarsOnPass marks={week.marks} />
        </div>
      ) : null}
    </div>
  );
}
