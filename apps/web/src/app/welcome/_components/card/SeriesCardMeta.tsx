'use client';

import Image from 'next/image';

import {
  calendarGlyph,
  seasonGlyph,
  shieldGlyph,
  tagGlyph,
} from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import { RatedBadge } from '@/components/ui/rating/ImdbBadge';
import type { WelcomeCard } from '@/lib/welcome/card';

/**
 * The focus card's hero facts over the still: title (or title treatment logo),
 * meta row (year, seasons, genres, age rating, streaming service), overview in
 * whole sentences, and IMDb rating.
 */
export default function SeriesCardMeta({
  card,
  fallbackTitle,
}: Readonly<{
  card: WelcomeCard | null | undefined;
  fallbackTitle: string;
}>) {
  const title = card?.title ?? fallbackTitle;
  const seasonWord = card
    ? `${card.seasons} ${card.seasons === 1 ? 'season' : 'seasons'}`
    : null;
  return (
    <div className="flex flex-col items-start gap-3">
      {card?.logo ? (
        <Image
          alt={title}
          className="max-h-20 w-auto max-w-[360px] object-contain object-left md:max-h-24"
          height={96}
          src={card.logo}
          width={360}
        />
      ) : (
        <h3 className="font-display text-display text-balance text-white">
          {title}
        </h3>
      )}
      {card ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-body-sm text-white/75">
          {card.year ? (
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Icon glyph={calendarGlyph} size={14} />
              {card.year}
            </span>
          ) : null}
          {seasonWord ? (
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Icon glyph={seasonGlyph} size={14} />
              {seasonWord}
            </span>
          ) : null}
          {card.genres ? (
            <span className="inline-flex items-center gap-1.5">
              <Icon glyph={tagGlyph} size={14} />
              {card.genres}
            </span>
          ) : null}
          {card.ageRating ? (
            <span className="inline-flex items-center gap-1.5">
              <Icon glyph={shieldGlyph} size={14} />
              {card.ageRating}
            </span>
          ) : null}
          {card.service ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-caption text-white">
              <Image
                alt=""
                className="size-4 rounded-4"
                height={16}
                src={card.service.logo}
                width={16}
              />
              {card.service.name}
            </span>
          ) : null}
        </div>
      ) : null}
      {card?.overview ? (
        <p className="max-w-[560px] text-body-sm text-pretty text-white/80 md:text-body">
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
