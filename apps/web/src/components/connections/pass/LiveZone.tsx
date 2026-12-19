'use client';

import type { AppConnectionCard } from '@tvseri.es/schemas';
import Link from 'next/link';
import { type CSSProperties, use, useEffect, useState } from 'react';

import CodeBadge from '@/components/ui/button/CodeBadge';
import { Ghost, TextLine } from '@/components/ui/ghost/ghosts';
import { PICTURE_LAYER } from '@/components/ui/picture/pictureSurface';
import TitleArt, {
  TitleArtFoot,
  TitleArtShade,
} from '@/components/ui/title/TitleArt';
import { titleArt } from '@/components/ui/title/titleArtSpec';
import cn from '@/lib/cn';
import { dayName, type WeekDay, weekOf } from '@/lib/connections/scrobbleWeek';
import { useLoadedNow } from '@/lib/format/useLoadedNow';
import whenIdle, { IDLE_PRELOAD } from '@/lib/lazy/whenIdle';
import showPath from '@/lib/routing/showPath';
import { scaledHeight } from '@/lib/scaledHeight';
import { localDay } from '@/lib/viewer/dayClock';
import LocalMoment from '../LocalMoment';
import { FacePicturesContext } from './FacePicturesContext';
import { PassZone } from './Pass';
import PassImage from './PassImage';

type LastWatched = NonNullable<AppConnectionCard['lastWatched']>;
type Week = NonNullable<AppConnectionCard['week']>;

/** The day pressed on an opened pass; its Earlier shows that day */
export type DayPick = Readonly<{
  day: string | null;
  onPick: (day: WeekDay) => void;
}>;

/**
 * The bars, 4 wide: the busiest day's height on a pass under 500 wide and
 * from there, the least a day with plays gets, an empty day's
 */
const TALLEST = 18;
const TALLEST_WIDE = 40;
const LEAST = 10;
const EMPTY = 6;
const SLOTS = [0, 1, 2, 3, 4, 5, 6] as const;

const CARD = { size: 'pass', variant: 'card' } as const;
const { backdrop: BACKDROP, logo: LOGO } = titleArt(CARD);

/*
 * The face's boxes, its ghost's too. The tile stands 8 from the pass's
 * edges, 16:9 and never over 220 (its `::before` holds that), taller only
 * for text that needs it
 */
const ZONE = 'm-0 px-2 pb-2';
const TILE =
  "relative grid grid-cols-[minmax(0,1fr)] overflow-hidden rounded-14 bg-white/6 *:[grid-area:1/1] before:aspect-video before:max-h-55 before:w-full before:content-[''] before:[grid-area:1/1]";
const PICTURE_TILE = `${TILE} image-rim`;
const WORDS = 'relative w-full';
/** The tile's full width, or up to the week on a pass 500 wide */
const EPISODE =
  'flex h-5.5 items-center gap-2 text-[13px]/5.5 text-white @min-[500px]/pass:pr-45';
/** Level with the days' letters; on a pass too narrow for both, over them */
const TIME =
  'mt-6.5 text-[13px]/4 whitespace-nowrap text-white/80 tabular-nums @max-[308px]/pass:mt-1 @min-[500px]/pass:mt-1 @min-[500px]/pass:leading-5';
/** The last letter ends at the inset, its day 8 past it */
const DAYS =
  '-mr-2 flex flex-none @max-[308px]/pass:-ml-2 @max-[308px]/pass:justify-between';
/** On the tile: at the foot, at the right */
const DAYS_PLACE =
  '@min-[308px]/pass:absolute @min-[308px]/pass:right-0 @min-[308px]/pass:bottom-0';
const TILE_DAYS = `${DAYS} ${DAYS_PLACE}`;
const DAY =
  'flex h-11 w-6 flex-col items-center justify-end gap-1 rounded-6 @min-[500px]/pass:h-14.5';
const DAY_BUTTON = `${DAY} cursor-pointer disabled:cursor-default`;
const BAR =
  'block h-(--bar) w-1 rounded-full transition-opacity duration-220 @min-[500px]/pass:h-(--bar-wide)';
const GHOST_LOGO = `${LOGO.box} flex items-end`;

/** 648 at most; as 640, a sharp screen takes the 1280 file, not the 1920 one */
const SIZES = '(min-width: 540px) 640px, 95vw';
/** One that doesn't load takes its shade along */
const PICTURE = `${PICTURE_LAYER} not-has-[img]:hidden`;

const barHeights = (count: number, busiest: number) => {
  const height = (tallest: number) =>
    `${count > 0 ? scaledHeight(count, busiest, tallest, LEAST) : EMPTY}px`;
  return {
    '--bar': height(TALLEST),
    '--bar-wide': height(TALLEST_WIDE),
  } as CSSProperties;
};

function Day({
  busiest,
  day,
  pick,
}: Readonly<{
  busiest: number;
  day: WeekDay | undefined;
  pick: DayPick | null;
}>) {
  const count = day?.count ?? 0;
  const picked = day !== undefined && pick?.day === day.key;
  const others = pick !== null && pick.day !== null && !picked;
  const style = barHeights(count, busiest);
  const bar = cn(
    BAR,
    count > 0 ? 'bg-white' : 'bg-white/22',
    others && count > 0 && 'opacity-50',
  );
  const letter = cn(
    'text-[11px]/3.5',
    picked ? 'font-bold' : 'font-medium',
    picked || (day?.isToday && !others) ? 'text-white' : 'text-white/60',
  );
  const label = day ? dayName(day) : undefined;
  const press = day && pick ? () => pick.onPick(day) : undefined;
  const disabled = press === undefined || count === 0;
  return (
    <button
      aria-label={label}
      aria-pressed={pick ? picked : undefined}
      className={DAY_BUTTON}
      disabled={disabled}
      onClick={press}
      type="button"
    >
      <i className={bar} style={style} />
      <span aria-hidden="true" className={letter}>
        {day?.letter ?? '\u00a0'}
      </span>
    </button>
  );
}

/**
 * The seven days ending today on this clock: a white bar for a day with
 * plays, a short mark otherwise. The server sends the marks; the days are
 * the viewer's, so the server draws the room. On an opened pass a day with
 * plays can be pressed.
 */
function WeekOnPass({
  className,
  pick,
  week,
}: Readonly<{ className: string; pick: DayPick | null; week: Week }>) {
  const now = useLoadedNow();
  const days =
    now === null
      ? null
      : weekOf(
          week.marks.map((watchedAt) => ({ watchedAt })),
          localDay(now),
        );
  const busiest = days ? Math.max(...days.map(({ count }) => count)) : 0;
  return (
    <fieldset aria-label={week.title} className={className}>
      {SLOTS.map((slot) => (
        <Day busiest={busiest} day={days?.[slot]} key={slot} pick={pick} />
      ))}
    </fieldset>
  );
}

/** Its room stays without a code or a name, so the rest keeps its place */
function Episode({ last }: Readonly<{ last: LastWatched }>) {
  const { code, episodeTitle } = last;
  return (
    <p className={EPISODE}>
      {code === null ? null : <CodeBadge code={code} size="meta" />}
      {episodeTitle === null ? null : (
        <span className="min-w-0 truncate" title={episodeTitle}>
          {episodeTitle}
        </span>
      )}
    </p>
  );
}

function Watched({ last }: Readonly<{ last: LastWatched }>) {
  const { at, heading } = last;
  return (
    <p className={TIME}>
      <span className="sr-only">{heading} </span>
      <LocalMoment at={at.at} prefix={at.prefix} style={at.style} />
    </p>
  );
}

/** The series' logo, or its title; on an opened pass it leads to its series */
function LastTitle({
  last: { logo, seriesId, title },
  links,
}: Readonly<{ last: LastWatched; links: boolean }>) {
  const art = (
    <TitleArt as="h3" loading="eager" src={logo} title={title} {...CARD} />
  );
  if (seriesId === null) {
    return art;
  }
  const href = showPath(seriesId);
  // The link lies over it: around it, opening would draw the logo anew
  return (
    <div className="relative max-w-full">
      {art}
      {links ? (
        <Link
          aria-label={title}
          className="absolute inset-0"
          href={href}
          prefetch={false}
        />
      ) : null}
    </div>
  );
}

/**
 * Whether the face's pictures may load: at once on a pass in view; on one
 * the stack covers, as the browser idles where it can open, else not at all
 */
function usePictures(): boolean {
  const when = use(FacePicturesContext);
  const [ready, setReady] = useState(when === 'now');
  useEffect(
    () =>
      when === 'idle' && !ready
        ? whenIdle(() => setReady(true), IDLE_PRELOAD)
        : undefined,
    [ready, when],
  );
  return ready || when === 'now';
}

/**
 * A live pass: the last watched series' picture as a tile, its logo, the
 * episode and when at the foot, the week beside them. Before anything was
 * watched there is only the week, or one line while nothing has come at all.
 */
export default function LiveZone({
  last,
  opened = false,
  pick = null,
  week,
}: Readonly<{
  last: LastWatched | null;
  /** On an opened pass: its logo leads to its series */
  opened?: boolean;
  pick?: DayPick | null;
  week: Week | null;
}>) {
  const pictures = usePictures();
  if (last === null && !week?.marks.length) {
    return (
      <PassZone>
        <p className="text-meta text-white/80">{week?.label}</p>
      </PassZone>
    );
  }
  if (last === null) {
    return (
      <PassZone className="flex items-end justify-between gap-3">
        <p className="pb-4.5 text-meta text-white/80">{week?.label}</p>
        {week ? <WeekOnPass className={DAYS} pick={pick} week={week} /> : null}
      </PassZone>
    );
  }
  // Covered by the pass in front: its room is enough
  if (!pictures) {
    return (
      <PassZone className={ZONE}>
        <div className={TILE} />
      </PassZone>
    );
  }
  const written = last.logo === null ? 'written' : undefined;
  return (
    <PassZone className={ZONE}>
      <div className={PICTURE_TILE}>
        {last.backdrop === null ? null : (
          <span aria-hidden="true" className={PICTURE}>
            <PassImage
              alt=""
              className={BACKDROP}
              fallback={null}
              loading="eager"
              sizes={SIZES}
              src={last.backdrop}
            />
            <TitleArtShade extra={written} {...CARD} />
          </span>
        )}
        <TitleArtFoot as="div" {...CARD}>
          <LastTitle last={last} links={opened} />
          <div className={WORDS}>
            <Episode last={last} />
            <Watched last={last} />
            {week ? (
              <WeekOnPass className={TILE_DAYS} pick={pick} week={week} />
            ) : null}
          </div>
        </TitleArtFoot>
      </div>
    </PassZone>
  );
}

/** The same face before anything is read, box for box */
export function LiveZoneGhost() {
  return (
    <PassZone className={ZONE}>
      <div className={TILE}>
        <TitleArtFoot as="div" {...CARD}>
          <span className={GHOST_LOGO}>
            <Ghost className="h-7 w-32 rounded-6" />
          </span>
          <div className={WORDS}>
            <div className={EPISODE}>
              <Ghost className="h-5.5 w-13.5 rounded-6" />
              <Ghost className="h-3 w-20 rounded-4" />
            </div>
            <div className={TIME}>
              <TextLine className="text-[13px]/4" width="w-20" />
            </div>
            <div className={TILE_DAYS}>
              {SLOTS.map((slot) => (
                <span className={DAY} key={slot}>
                  <Ghost className="h-1.5 w-1 rounded-full" />
                  <span className="h-3.5" />
                </span>
              ))}
            </div>
          </div>
        </TitleArtFoot>
      </div>
    </PassZone>
  );
}
