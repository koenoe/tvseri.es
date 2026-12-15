import type { SeriesDetails } from '@tvseri.es/schemas';
import * as v from 'valibot';

import { seriesSeasons } from '@/lib/format/status';
import type { Where } from '@/lib/watchProviders/pickWhere';

/** About three lines of the card's overview */
const OVERVIEW_LENGTH = 210;

/**
 * The welcome card's series, as the series page's hero has it: the title
 * treatment, the meta row (year, seasons, genres, the age rating, where it
 * streams), the overview in whole sentences and the IMDb rating.
 * `GET /api/me/welcome/series/:id`, from the series page's cached loaders;
 * the page reads it back with this schema.
 */
export const WelcomeCardSchema = v.pipe(
  v.object({
    ageRating: v.nullable(v.string()),
    backdrop: v.nullable(v.string()),
    backdropColor: v.nullable(v.string()),
    genres: v.string(),
    id: v.number(),
    imdbId: v.nullable(v.string()),
    logo: v.nullable(v.string()),
    overview: v.string(),
    rating: v.nullable(
      v.pipe(v.object({ value: v.number(), votes: v.number() }), v.readonly()),
    ),
    seasons: v.number(),
    service: v.nullable(
      v.pipe(v.object({ logo: v.string(), name: v.string() }), v.readonly()),
    ),
    title: v.string(),
    year: v.string(),
  }),
  v.readonly(),
);

export type WelcomeCard = v.InferOutput<typeof WelcomeCardSchema>;

/**
 * The overview cut after a whole sentence once it passes `max` characters
 * (the first sentence always stays), so it never ends mid-thought
 */
export function excerpt(text: string, max = OVERVIEW_LENGTH): string {
  const sentences = text.trim().match(/[^.!?]+[.!?]+(?:\s+|$)/g);
  if (!sentences) {
    return text.trim();
  }
  let out = '';
  for (const sentence of sentences) {
    if (out && (out + sentence).trim().length > max) {
      break;
    }
    out += sentence;
  }
  return out.trim();
}

export function welcomeCardOf(
  series: SeriesDetails,
  extra: Readonly<{
    ageRating: string | null;
    rating: WelcomeCard['rating'];
    where: Where | null;
  }>,
): WelcomeCard {
  return {
    ageRating: extra.ageRating,
    backdrop: series.backdropImage || null,
    backdropColor: series.backdropColor || null,
    genres: series.genres.map((genre) => genre.name).join(', '),
    id: series.id,
    imdbId: series.externalIds?.imdbId || null,
    logo: series.titleTreatmentImage || null,
    overview: excerpt(series.description),
    rating: extra.rating,
    seasons: seriesSeasons(series).airedSeasons,
    service: extra.where
      ? { logo: extra.where.logo, name: extra.where.name }
      : null,
    title: series.title,
    year: series.releaseYear,
  };
}
