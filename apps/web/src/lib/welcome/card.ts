import type { SeriesDetails, WatchProvider } from '@tvseri.es/schemas';
import * as v from 'valibot';

import { seriesSeasons } from '@/lib/format/status';
import { pickWhere } from '@/lib/watchProviders/pickWhere';
import { foldPlan, yourService } from '@/lib/watchProviders/yourService';

const CardServiceSchema = v.pipe(
  v.object({ logo: v.string(), name: v.string() }),
  v.readonly(),
);

/** About three lines of the card's overview */
const OVERVIEW_LENGTH = 210;

/**
 * The welcome card's series, as the series page's hero has it: the title
 * treatment, the meta row (year, seasons, genres, the age rating, where it
 * streams), the overview in whole sentences and the IMDb rating.
 * `GET /api/welcome/series/:id`, from the series page's cached loaders;
 * the page reads it back with this schema. One answer per region: `service`
 * is the first service it streams on, and `offers` the region's services
 * that stream it, so the client shows the member's own (`cardFor`).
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
    offers: v.pipe(
      v.array(
        v.pipe(
          v.object({ id: v.number(), logo: v.string(), name: v.string() }),
          v.readonly(),
        ),
      ),
      v.readonly(),
    ),
    overview: v.string(),
    rating: v.nullable(
      v.pipe(v.object({ value: v.number(), votes: v.number() }), v.readonly()),
    ),
    seasons: v.number(),
    service: v.nullable(CardServiceSchema),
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

/**
 * The region's services that stream the series, in the region's order (TMDB's
 * display priority), each with the name and logo the card shows for it: the
 * match `yourService` makes (by id, or by name with an ads plan folded in;
 * never a channel)
 */
export function cardOffers(
  stream: ReadonlyArray<WatchProvider>,
  listed: ReadonlyArray<WatchProvider>,
): WelcomeCard['offers'] {
  return listed.flatMap((service) => {
    const match = yourService(stream, [service]);
    return match
      ? [{ id: service.id, logo: match.logo, name: foldPlan(match.name) }]
      : [];
  });
}

/**
 * The card for the member's services: the first of theirs, in the region's
 * order, that streams it ("Netflix"), else the first service it streams on,
 * as the series page's Where to watch picks (`pickWhere`)
 */
export function cardFor(
  card: WelcomeCard,
  services: ReadonlyArray<number>,
): WelcomeCard {
  const picked = new Set(services);
  const yours = card.offers.find((offer) => picked.has(offer.id));
  return yours
    ? { ...card, service: { logo: yours.logo, name: yours.name } }
    : card;
}

export function welcomeCardOf(
  series: SeriesDetails,
  extra: Readonly<{
    ageRating: string | null;
    rating: WelcomeCard['rating'];
    /** The region's services and what streams the series there; null when either read failed */
    where: Readonly<{
      listed: ReadonlyArray<WatchProvider>;
      stream: ReadonlyArray<WatchProvider>;
    }> | null;
  }>,
): WelcomeCard {
  const first = extra.where
    ? pickWhere({ stream: extra.where.stream }, [])
    : null;
  return {
    ageRating: extra.ageRating,
    backdrop: series.backdropImage || null,
    backdropColor: series.backdropColor || null,
    genres: series.genres.map((genre) => genre.name).join(', '),
    id: series.id,
    imdbId: series.externalIds?.imdbId || null,
    logo: series.titleTreatmentImage || null,
    offers: extra.where
      ? cardOffers(extra.where.stream, extra.where.listed)
      : [],
    overview: excerpt(series.description),
    rating: extra.rating,
    seasons: seriesSeasons(series).airedSeasons,
    service: first ? { logo: first.logo, name: first.name } : null,
    title: series.title,
    year: series.releaseYear,
  };
}
