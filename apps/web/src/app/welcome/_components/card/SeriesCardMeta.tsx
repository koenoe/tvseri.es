'use client';

import Image from 'next/image';

import {
  calendarGlyph,
  seasonGlyph,
  tagGlyph,
} from '@/components/ui/icon/glyphs';
import MetaItem from '@/components/ui/meta/MetaItem';
import MetaRow from '@/components/ui/meta/MetaRow';
import { RatedBadge } from '@/components/ui/rating/ImdbBadge';
import ServiceIcon, {
  type ServiceIconLayout,
} from '@/components/ui/service/ServiceIcon';
import { ratedLabel } from '@/lib/format/rating';
import type { WelcomeCard } from '@/lib/welcome/card';

const META_ROW = 'w-full gap-3 md:gap-4';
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
  const seasonWord =
    card && card.seasons > 0
      ? `${card.seasons} ${card.seasons === 1 ? 'season' : 'seasons'}`
      : null;
  const ratedTitle = card?.ageRating ? ratedLabel(card.ageRating) : undefined;
  return (
    <div className="flex w-full flex-col items-start gap-4 md:gap-5">
      {card?.logo ? (
        <Image
          alt={title}
          className="h-auto max-h-[60px] w-auto max-w-[240px] object-contain object-left md:max-h-[74px] md:max-w-[300px]"
          height={74}
          src={card.logo}
          width={300}
        />
      ) : (
        <h3 className="font-display text-display text-balance text-white">
          {title}
        </h3>
      )}
      {card ? (
        <MetaRow className={META_ROW}>
          <MetaItem icon={calendarGlyph}>{card.year}</MetaItem>
          <MetaItem icon={seasonGlyph}>{seasonWord}</MetaItem>
          <MetaItem icon={tagGlyph} shrink title={card.genres ?? undefined}>
            {card.genres}
          </MetaItem>
          {card.ageRating || card.service ? (
            <span className={RATING_PROVIDER}>
              {card.ageRating ? (
                <span
                  className="flex size-7 min-w-7 w-auto items-center justify-center rounded-6 border border-white/60 px-1.5 text-[12px] leading-5 opacity-60"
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
      ) : null}
      {card?.overview ? (
        <p className="line-clamp-3 max-w-[560px] text-body-sm text-pretty text-white/85 md:text-body md:text-white/80">
          {card.overview}
        </p>
      ) : null}
      {card?.rating ? (
        <RatedBadge
          imdbId={card.imdbId}
          value={card.rating.value}
          votes={card.rating.votes}
        />
      ) : null}
    </div>
  );
}
