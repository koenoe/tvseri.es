'use client';

import Image from 'next/image';

import { PULSE } from '@/components/ui/ghost/ghosts';
import {
  calendarGlyph,
  seasonGlyph,
  tagGlyph,
} from '@/components/ui/icon/glyphs';
import MetaItem from '@/components/ui/meta/MetaItem';
import MetaRow from '@/components/ui/meta/MetaRow';
import { RatedBadge } from '@/components/ui/rating/ImdbBadge';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import ServiceIcon, {
  type ServiceIconLayout,
} from '@/components/ui/service/ServiceIcon';
import cn from '@/lib/cn';
import { ratedLabel } from '@/lib/format/rating';
import type { WelcomeCard } from '@/lib/welcome/card';

const META_ROW = 'h-7 w-full gap-3 md:gap-4';
const RATING_PROVIDER = 'flex shrink-0 gap-2 max-md:ml-auto md:ml-6';
const SERVICE_ICON: ServiceIconLayout = {
  className: 'block size-7 rounded-4',
  size: 28,
};

/**
 * The focus card's hero facts over the still, matching `HeroMeta`,
 * `RatingAndProvider` and `ImdbBadge` on the series page: title (or title
 * treatment logo), one-line meta row (year, seasons, truncating genres,
 * outlined age rating and service tile), three-line overview, and IMDb rating.
 */
export default function SeriesCardMeta({
  card,
  fallbackTitle,
}: Readonly<{
  card: WelcomeCard | null | undefined;
  fallbackTitle: string;
}>) {
  const title = card?.title ?? fallbackTitle;
  const loading = card === undefined;
  const seasonWord =
    card && card.seasons > 0
      ? `${card.seasons} ${card.seasons === 1 ? 'season' : 'seasons'}`
      : null;
  const ratedTitle = card?.ageRating ? ratedLabel(card.ageRating) : undefined;
  const bar = cn('block rounded-4', GHOST_FILL);
  return (
    <div className="flex w-full flex-col items-start gap-4 md:gap-5">
      {loading ? (
        <span
          aria-hidden="true"
          className={cn(
            'block h-[60px] w-[200px] max-w-full rounded-8 md:h-[74px] md:w-[260px]',
            GHOST_FILL,
            PULSE,
          )}
        />
      ) : card?.logo ? (
        <Image
          alt={title}
          className="h-auto max-h-[60px] w-auto max-w-[240px] object-contain object-left md:max-h-[74px] md:max-w-[300px]"
          height={74}
          src={card.logo}
          width={300}
        />
      ) : (
        <h3 className="line-clamp-3 break-words font-display text-display text-balance text-white">
          {title}
        </h3>
      )}
      {loading ? (
        <div
          aria-hidden="true"
          className={cn(
            'flex w-full flex-col items-start gap-4 md:gap-5',
            PULSE,
          )}
        >
          <div className="flex w-full items-center gap-3 md:gap-4">
            <span className={cn(bar, 'h-4 w-12')} />
            <span className={cn(bar, 'h-4 w-20')} />
            <span className={cn(bar, 'h-4 w-36 max-w-full')} />
            <span className="ml-auto flex shrink-0 gap-2 md:ml-6">
              <span className={`block size-7 rounded-6 ${GHOST_FILL}`} />
              <span className={`block size-7 rounded-4 ${GHOST_FILL}`} />
            </span>
          </div>
          <div className="flex w-full max-w-[560px] flex-col gap-2">
            <span className={cn(bar, 'h-4 w-full')} />
            <span className={cn(bar, 'h-4 w-11/12')} />
            <span className={cn(bar, 'h-4 w-2/3')} />
          </div>
          <span className={`block h-6 w-24 rounded-6 ${GHOST_FILL}`} />
        </div>
      ) : card ? (
        <>
          <MetaRow className={META_ROW} fit="drop">
            <MetaItem icon={calendarGlyph}>{card.year}</MetaItem>
            <MetaItem icon={seasonGlyph}>{seasonWord}</MetaItem>
            <MetaItem icon={tagGlyph} shrink title={card.genres ?? undefined}>
              {card.genres}
            </MetaItem>
            {card.ageRating || card.service ? (
              <span className={RATING_PROVIDER}>
                {card.ageRating ? (
                  // the row's white/60, not dimmed again (`opacity-60` made it
                  // 36% white, under 4.5:1 on any ground); the edge as it was
                  <span
                    className="flex h-7 min-w-7 items-center justify-center rounded-6 border border-white/36 px-1.5 text-caption"
                    title={ratedTitle}
                  >
                    <span className="sr-only">Rated </span>
                    {card.ageRating}
                  </span>
                ) : null}
                {card.service ? (
                  <ServiceIcon
                    alt={card.service.name}
                    layout={SERVICE_ICON}
                    logo={card.service.logo}
                    title={card.service.name}
                  />
                ) : null}
              </span>
            ) : null}
          </MetaRow>
          {card.overview ? (
            <p className="line-clamp-3 max-w-[560px] text-body-sm text-pretty text-white/80 md:text-body">
              {card.overview}
            </p>
          ) : null}
          {card.rating ? (
            <RatedBadge
              imdbId={card.imdbId}
              value={card.rating.value}
              votes={card.rating.votes}
            />
          ) : null}
        </>
      ) : null}
    </div>
  );
}
