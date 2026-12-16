import type { StatsNight } from '@tvseri.es/schemas';
import { formatDuration, plural } from '@tvseri.es/utils';
import Image from 'next/image';
import Link from 'next/link';

import Badge from '@/components/ui/button/Badge';
import { Ghost, TextLine } from '@/components/ui/ghost/ghosts';
import {
  bingeGlyph,
  calendarGlyph,
  clockGlyph,
  eyeGlyph,
  moonGlyph,
} from '@/components/ui/icon/glyphs';
import MetaItem from '@/components/ui/meta/MetaItem';
import MetaRow from '@/components/ui/meta/MetaRow';
import { pictureShade } from '@/components/ui/picture/pictureShade';
import { PICTURE_LAYER } from '@/components/ui/picture/pictureSurface';
import CardRim from '@/components/ui/tile/CardRim';
import TitleArt, {
  TitleArtFoot,
  TitleArtShade,
} from '@/components/ui/title/TitleArt';
import { titleArt } from '@/components/ui/title/titleArtSpec';
import { isUnavailable } from '@/lib/cache/unavailable';
import cn from '@/lib/cn';
import { episodeRun } from '@/lib/marking/copy';
import showPath from '@/lib/routing/showPath';
import {
  getSeriesArt,
  getShows,
  getWhen,
  type SeriesArt,
} from '@/lib/stats/loaders';
import {
  alsoBigText,
  bingeText,
  dominantSeries,
  longDay,
  type NightSeries,
  nightLine,
  pickBinge,
} from '@/lib/stats/nightModel';
import { dateMs, shortDay } from '@/lib/stats/weeks';
import StatsUnavailable from '../../../_components/StatsUnavailable';
import type { SectionProps } from '../types';
import Lane, { LaneGhost } from '../ui/Lane';
import { ghostHeight, laneHeight, lanePhoneHeight } from '../ui/laneSize';

/** The night's picture layer, on the show's colour (white at 5% without one) */
const NIGHT_PICTURE = cn(PICTURE_LAYER, 'bg-white/5');

const NIGHT_BACKDROP = titleArt({ variant: 'card' }).backdrop;

/** The art a night's show brings, or nothing when it can't be read */
async function artOf(seriesId: number | undefined): Promise<SeriesArt | null> {
  if (seriesId === undefined) {
    return null;
  }
  const art = await getSeriesArt(seriesId);
  return isUnavailable(art) ? null : art;
}

/**
 * "Biggest night": the evening with the most episodes. The phone shows the card
 * alone.
 */
export default async function BiggestNight({ user, year }: SectionProps) {
  const [when, shows] = await Promise.all([
    getWhen(user.id, year),
    getShows(user.id, year),
  ]);
  if (isUnavailable(when)) {
    return (
      <StatsUnavailable
        placeholder={<BiggestNightSkeleton />}
        title={'Biggest night'}
      />
    );
  }
  const night = when.biggestNight;
  const series = night ? dominantSeries(night.items) : undefined;
  if (!night || !series) {
    return null;
  }
  const otherNight = when.otherNights[0];
  const other = otherNight ? dominantSeries(otherNight.items) : undefined;
  const binge = isUnavailable(shows) ? undefined : pickBinge(shows.shows);
  const [art, otherArt, bingeArt] = await Promise.all([
    artOf(series.seriesId),
    artOf(other?.seriesId),
    artOf(binge?.id),
  ]);
  const alsoBig =
    otherNight && other
      ? alsoBigText(
          otherNight.items,
          otherNight.date,
          otherArt?.seasons ?? null,
        )
      : undefined;
  const bingeLine = binge
    ? bingeText(binge, bingeArt?.seasons ?? null)
    : undefined;
  return (
    <Lane className="max-md:p-4" id="biggest-night-title" title="Biggest night">
      <NightCard art={art} night={night} series={series} />
      <div className="flex flex-col gap-2.5 px-0.5 pt-1 max-md:hidden">
        <MetaRow>
          <MetaItem icon={moonGlyph} shrink>
            {alsoBig}
          </MetaItem>
        </MetaRow>
        <MetaRow>
          <MetaItem icon={bingeGlyph} shrink>
            {bingeLine}
          </MetaItem>
        </MetaRow>
      </div>
    </Lane>
  );
}

/** The backdrop card, the same at every width. */
function NightCard({
  art,
  night,
  series,
}: Readonly<{
  art: SeriesArt | null;
  night: StatsNight;
  series: NightSeries;
}>) {
  const href = showPath(series.seriesId, series.slug);
  const label = `${series.title}, ${plural(night.episodes, 'episode')} on ${longDay(night.date)}`;
  const line = nightLine(series.items, art?.seasons ?? null);
  // the badge: the marking core's one run format ("S02E07–E12")
  const code = episodeRun(series.items);
  const backdropColor = art?.backdropColor;
  const cardStyle = backdropColor
    ? { ...pictureShade(backdropColor), backgroundColor: backdropColor }
    : undefined;
  return (
    <Link
      aria-label={label}
      className="relative block h-[230px] overflow-hidden rounded-12 md:h-auto md:min-h-[230px] md:flex-1"
      href={href}
    >
      {/* the card's colour, the backdrop and its fade: one layer, clipped
          once by the corners (a colour on the link itself shows through the
          corners' part pixels) */}
      <span aria-hidden className={NIGHT_PICTURE} style={cardStyle}>
        {art?.backdropImage ? (
          <Image
            alt=""
            className={NIGHT_BACKDROP}
            fill
            loading="lazy"
            sizes="(min-width: 768px) 33vw, 100vw"
            src={art.backdropImage}
          />
        ) : null}
        <TitleArtShade variant="card" />
      </span>
      <TitleArtFoot variant="card">
        <TitleArt
          src={art?.titleTreatmentImage}
          title={series.title}
          variant="card"
        />
        <span className="flex w-full min-w-0 flex-col gap-2">
          <span className="flex items-center gap-2.5">
            <Badge variant="code">{code}</Badge>
            <span className="min-w-0 truncate font-semibold text-body">
              {line}
            </span>
          </span>
          {/* The card clips: facts drop whole from the end, never cut. The
              runtime is what made the night the biggest, so it leads and the
              episode count drops first on a narrow phone */}
          <MetaRow fit="drop">
            <MetaItem icon={clockGlyph}>
              {formatDuration(night.runtimeMinutes)}
            </MetaItem>
            <MetaItem icon={calendarGlyph}>
              {shortDay(dateMs(night.date))}
            </MetaItem>
            <MetaItem icon={eyeGlyph}>
              {plural(night.episodes, 'episode')}
            </MetaItem>
          </MetaRow>
        </span>
      </TitleArtFoot>
      <CardRim />
    </Link>
  );
}

/** The card (230px, at least that on desktop) and, on desktop, its two lines (4 + 20 + 10 + 20) */
const CARD_PX = 230;
const LINES_PX = 4 + 20 + 10 + 20;

const GHOST_HEIGHT = ghostHeight(
  laneHeight([CARD_PX, LINES_PX]),
  lanePhoneHeight([CARD_PX]),
);

export function BiggestNightSkeleton() {
  return (
    <LaneGhost
      className="max-md:p-4"
      height={GHOST_HEIGHT}
      title="Biggest night"
    >
      <Ghost className="min-h-0 flex-1 rounded-12" />
      <TextLine className="text-meta" width="w-3/4" />
    </LaneGhost>
  );
}
