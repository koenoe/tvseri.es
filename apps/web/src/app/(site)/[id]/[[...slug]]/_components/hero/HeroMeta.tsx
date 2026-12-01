import { landingSlugForId } from '@tvseri.es/constants';
import type { TvSeries } from '@tvseri.es/schemas';
import { plural } from '@tvseri.es/utils';
import Link from 'next/link';
import type { ReactNode } from 'react';

import {
  calendarGlyph,
  seasonGlyph,
  tagGlyph,
} from '@/components/ui/icon/glyphs';
import MetaItem from '@/components/ui/meta/MetaItem';
import MetaRow from '@/components/ui/meta/MetaRow';
import { seriesSeasons } from '@/lib/format/status';
import landingPath from '@/lib/routing/landingPath';

/**
 * A genre link: 16px of text, 40px to the pointer. Off-centre on purpose: the
 * progress line below starts 4px under the row on phones (1px while docked),
 * so the reach goes 17px up (only the title, not a target, is there) and 7px
 * down. On phones the genres' line sits under the rating and logo, so it
 * reaches only into the 4px between the lines.
 */
const GENRE_LINK =
  'relative hover:underline after:absolute after:inset-x-0 after:-top-[17px] after:-bottom-[7px] max-md:after:-top-1';

/**
 * MetaItem's truncating text box clips; room for the links' reach, same box.
 * Phones: a line of its own under the year, seasons, rating and logo, whose
 * room left the genres "Dra…"
 */
const GENRES_ITEM =
  '*:last:-mt-[17px] *:last:-mb-[7px] *:last:pt-[17px] *:last:pb-[7px] max-md:order-last max-md:basis-full max-md:*:last:-mt-1 max-md:*:last:pt-1';

/** Phones name two genres, so the line holds them whole */
const PHONE_GENRES = 2;

function Genres({ genres }: Readonly<{ genres: TvSeries['genres'] }>) {
  return genres.map((genre, index) => {
    const slug = landingSlugForId('genre', genre.id);
    const shown = index < PHONE_GENRES ? undefined : 'max-md:hidden';
    return (
      <span className={shown} data-genre="" key={genre.id}>
        {index > 0 ? ', ' : null}
        {slug ? (
          <Link className={GENRE_LINK} href={landingPath('genre', slug)}>
            {genre.name}
          </Link>
        ) : (
          genre.name
        )}
      </span>
    );
  });
}

/**
 * Phones: the full width, so the age rating and logo end at its right edge,
 * and the genres' line 4px under it
 */
const ROW = 'gap-3 max-md:w-full max-md:flex-wrap max-md:gap-y-1 md:gap-4';

/**
 * The facts under the title: year, seasons, genres (links to the genre
 * landing) and, from the viewer's region, the age rating and provider logo at
 * the end of the row. Phones: the genres (two of them) on a line of their
 * own under the rest, truncating only should two not fit.
 */
export default function HeroMeta({
  children,
  series,
}: Readonly<{
  /** The age rating and provider hole. */
  children?: ReactNode;
  series: Pick<
    TvSeries,
    'genres' | 'numberOfSeasons' | 'releaseYear' | 'seasons' | 'status'
  >;
}>) {
  const genreNames = series.genres.map((genre) => genre.name).join(', ');
  const { airedSeasons } = seriesSeasons(series);
  return (
    <MetaRow className={ROW}>
      <MetaItem icon={calendarGlyph}>{series.releaseYear}</MetaItem>
      {airedSeasons > 0 ? (
        <MetaItem icon={seasonGlyph}>{plural(airedSeasons, 'season')}</MetaItem>
      ) : null}
      {series.genres.length > 0 ? (
        <MetaItem
          className={GENRES_ITEM}
          icon={tagGlyph}
          shrink
          title={genreNames}
        >
          <Genres genres={series.genres} />
        </MetaItem>
      ) : null}
      {children}
    </MetaRow>
  );
}
