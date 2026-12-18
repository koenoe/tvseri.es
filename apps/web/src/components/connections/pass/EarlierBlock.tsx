'use client';

import type { AppConnectionDetail } from '@tvseri.es/schemas';
import { plural } from '@tvseri.es/utils';
import Link from 'next/link';
import { type CSSProperties, type RefObject, useRef, useState } from 'react';

import CodeBadge from '@/components/ui/button/CodeBadge';
import {
  type TimelineDay,
  timelineDays,
} from '@/lib/connections/broughtInDays';
import { REVIEW_WORDS } from '@/lib/connections/review/words';
import type { WeekDay } from '@/lib/connections/scrobbleWeek';
import { useLoadedNow } from '@/lib/format/useLoadedNow';
import { viewerTimeZone } from '@/lib/format/viewerZone';
import showPath from '@/lib/routing/showPath';
import { localDay } from '@/lib/viewer/dayClock';
import { changeBlock } from './changeBlock';
import PassPoster from './PassPoster';
import {
  BLOCK,
  EARLIER_DAY,
  EARLIER_LINE,
  EARLIER_ROW,
  TITLE,
} from './pageGroups';

type Activity = NonNullable<AppConnectionDetail['activity']>;
type Mark = Activity['marks'][number];

const TIME = 'flex-none text-meta text-white/80 tabular-nums';

const atOf = (mark: Mark) => mark.at.at;

/** Rows at first: the latest, and a pressed day's */
const LATEST = 3;
const ON_A_DAY = 4;
const MORE = 10;

const MORE_BUTTON =
  'mt-3 flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-white/10 text-body-sm font-semibold transition-colors duration-150 hover:bg-white/16';

/** Each row of a day just pressed comes in 40 ms after the one before */
const ROW_IN =
  'transition-[opacity,translate] duration-220 delay-(--row-delay) ease-out motion-safe:starting:translate-y-1.5 starting:opacity-0';

type Row = TimelineDay<Mark>['rows'][number];

function MarkRow({
  arrives,
  known,
  mark,
}: Readonly<{
  /** Its turn among the rows a press brought; null for those the page had */
  arrives: number | null;
  /** The viewer's clock is known; until then the time holds its room */
  known: boolean;
  mark: Row;
}>) {
  const style =
    arrives === null
      ? undefined
      : ({ '--row-delay': `${arrives * 40}ms` } as CSSProperties);
  const classes = arrives === null ? EARLIER_ROW : `${EARLIER_ROW} ${ROW_IN}`;
  const href = showPath(mark.seriesId);
  return (
    <li className={classes} style={style}>
      <PassPoster
        className="h-13.5 w-9 rounded-6"
        poster={mark.poster}
        sizes="36px"
        title=""
      />
      <span className="flex min-w-0 flex-col">
        <span className={EARLIER_LINE}>
          <Link
            className="line-clamp-2 min-w-0 text-[15px]/5.5 font-medium hover:underline"
            href={href}
            prefetch={false}
          >
            {mark.title}
          </Link>
          <span className={known ? TIME : `${TIME} invisible`}>
            {mark.time}
          </span>
        </span>
        <span className="mt-0.5 flex items-start gap-2 text-white/80">
          <CodeBadge code={mark.code} size="tile" />
          {mark.episodeTitle === null ? null : (
            <span className="line-clamp-2 min-w-0 pt-px text-[13px]/4.5">
              {mark.episodeTitle}
            </span>
          )}
        </span>
      </span>
    </li>
  );
}

/**
 * What came in before the episode on an opened pass's face, by day, or the
 * day pressed in its week, every episode of it
 */
export default function EarlierBlock({
  activity,
  block,
  day,
  onFace,
  pressed,
}: Readonly<{
  activity: Activity;
  block: RefObject<HTMLElement | null>;
  day: WeekDay | null;
  /** The newest is on the pass's face: not again here */
  onFace: boolean;
  /** A press brought the day: only then its rows come in one after another */
  pressed: boolean;
}>) {
  const now = useLoadedNow();
  const list = useRef<HTMLDivElement>(null);
  const [extra, setExtra] = useState({ day: day?.key, rows: 0 });
  const more = extra.day === day?.key ? extra.rows : 0;
  const marks =
    day === null
      ? activity.marks.slice(onFace ? 1 : 0)
      : activity.marks.filter(({ at }) => localDay(at.at) === day.key);
  const [newest] = marks;
  if (!newest) {
    return null;
  }
  const first = day === null ? LATEST : ON_A_DAY;
  const shown = marks.slice(0, first + more);
  const left = marks.length - shown.length;
  const { words } = activity;
  const known = now !== null;
  // The server doesn't know the viewer's days: it draws UTC's, unworded,
  // which are nearly always as many
  const days = timelineDays(
    shown,
    atOf,
    now ?? newest.at.at,
    known ? viewerTimeZone() : 'UTC',
  );
  const turns = new Map(shown.map(({ key }, index) => [key, index]));
  const arrivesAt = (key: string) => {
    const index = turns.get(key) ?? 0;
    if (index >= first) {
      return Math.min((index - first) % MORE, 4);
    }
    return pressed ? Math.min(index, 4) : null;
  };
  const moreLabel = REVIEW_WORDS.showNext.replace(
    '{n}',
    `${Math.min(MORE, left)}`,
  );
  const showMore = () => {
    const from = shown.length;
    changeBlock(block.current, () =>
      setExtra({ day: day?.key, rows: more + MORE }),
    );
    // Focus goes on from where the button was (it may have left)
    list.current
      ?.querySelectorAll<HTMLElement>('a')
      [from]?.focus({ preventScroll: true });
  };
  return (
    <section className={`${BLOCK} py-4`} ref={block}>
      <div aria-live="polite">
        {day === null ? (
          <h3 className="sr-only">{onFace ? words.earlier : words.latest}</h3>
        ) : (
          <div className={EARLIER_LINE}>
            <h3 className={TITLE}>{day.label}</h3>
            <span className={TIME}>{plural(marks.length, 'episode')}</span>
          </div>
        )}
      </div>
      <div key={day?.key ?? 'latest'} ref={list}>
        {days.map(({ key, label, rows }) => (
          <div key={key}>
            {day === null ? (
              <h4 className={known ? EARLIER_DAY : `${EARLIER_DAY} invisible`}>
                {label}
              </h4>
            ) : null}
            <ul>
              {rows.map((mark) => {
                const arrives = arrivesAt(mark.key);
                return (
                  <MarkRow
                    arrives={arrives}
                    key={mark.key}
                    known={known}
                    mark={mark}
                  />
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      {left > 0 ? (
        <button className={MORE_BUTTON} onClick={showMore} type="button">
          {moreLabel}
        </button>
      ) : null}
    </section>
  );
}
