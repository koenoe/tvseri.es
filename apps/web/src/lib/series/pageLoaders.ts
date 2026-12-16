import 'server-only';

import type {
  Keyword,
  Person,
  Rating,
  SeriesDetails,
  TvSeries,
  WatchProvider,
} from '@tvseri.es/schemas';
import { knownColorOrEmpty } from '@tvseri.es/utils';
import { cacheLife, cacheTag } from 'next/cache';

import { apiFetch } from '@/lib/api/client';
import { tags } from '@/lib/cache/tags';
import {
  cacheLifeFor,
  isUnavailable,
  tryApi,
  type Unavailable,
} from '@/lib/cache/unavailable';
import {
  type CastCrewPerson,
  countPeople,
  toCastPerson,
  toCastStack,
} from '@/lib/series/castAndCrew';
import {
  loadSeasonEpisodes,
  loadSeries,
  loadSeriesCredits,
  loadWatchProviders,
} from '@/lib/series/loaders';
import type { ShowSeasonEpisodes } from '@/lib/series/seasonEpisodes';
import { pickWhere, type Where } from '@/lib/watchProviders/pickWhere';

/**
 * The show page's own cached reads, trimmed to what the page draws inside
 * the cached scope (primitive keys only). Shared sections prerender into the
 * show's static shell: each read goes through `tryApi`, and exactly one
 * `cacheLife` per run, the API's profile or `unavailable` (revalidated
 * after 30 s) when Unavailable.
 */

export type ShowResult =
  | Readonly<{ status: 'ok'; series: SeriesDetails }>
  | Readonly<{ status: 'not-found' }>
  | Unavailable;

/**
 * The show for the page and its metadata: found, not found (or adult), or
 * Unavailable. Built on the one cached `/series/:id` read (`loadSeries`,
 * which answers an outage itself), so it needs no cache scope of its own.
 */
export async function loadShow(id: number): Promise<ShowResult> {
  const series = await loadSeries(id);
  if (isUnavailable(series)) {
    return series;
  }
  return series && !series.isAdult
    ? { series, status: 'ok' }
    : { status: 'not-found' };
}

const CAST_SIZE = 10;

export type ShowCast = Readonly<{
  /** The desktop row: the first ten of the cast */
  faces: ReadonlyArray<CastCrewPerson>;
  /** The phone stack: the first five of the cast with a photo */
  stack: ReadonlyArray<CastCrewPerson>;
  /** The whole cast: no cast, no faces block (the "+N"s count `peopleCount`) */
  castCount: number;
  /** Everyone the sheet lists, each once: the cast, the creators and the crew */
  peopleCount: number;
}>;

/**
 * `GET /series/:id/credits` (the one cached read, `loadSeriesCredits`): the
 * faces the page draws and the counts of everyone. The whole list loads
 * only when the sheet opens (`/api/series/:id/credits`), so it never rides
 * in the page.
 */
export async function loadCast(
  id: number,
  creators: ReadonlyArray<Person>,
): Promise<ShowCast | Unavailable> {
  const credits = await loadSeriesCredits(id);
  if (isUnavailable(credits)) {
    return credits;
  }
  const cast = credits?.cast ?? [];
  return {
    castCount: cast.length,
    faces: cast.slice(0, CAST_SIZE).map(toCastPerson),
    peopleCount: countPeople(creators, cast, credits?.crew ?? []),
    stack: toCastStack(cast),
  };
}

/**
 * The season as the wall draws it (`loadSeasonEpisodes`): empty when the API
 * doesn't know it, null when the read failed (the wall's error state).
 */
export async function loadWallEpisodes(
  seriesId: number,
  seasonNumber: number,
): Promise<ShowSeasonEpisodes | null> {
  const season = await loadSeasonEpisodes(seriesId, seasonNumber);
  if (isUnavailable(season)) {
    return null;
  }
  return season ?? { episodes: [], seasonNumber };
}

/** `GET /series/:id/keywords`; [] when the show has none. */
export async function loadKeywords(
  id: number,
): Promise<ReadonlyArray<Keyword> | Unavailable> {
  'use cache';
  cacheTag(tags.series(id));
  const keywords = await tryApi(() =>
    apiFetch<Keyword[]>('/series/:id/keywords', {
      notFound: 'null',
      params: { id },
    }),
  );
  cacheLifeFor('medium', keywords);
  if (isUnavailable(keywords)) {
    return keywords;
  }
  return (keywords ?? []).map(({ id: keywordId, name }) => ({
    id: keywordId,
    name,
  }));
}

export type Recommendation = Readonly<{
  color: string;
  id: number;
  slug: string;
  title: string;
  poster: string;
}>;

/** `GET /series/:id/recommendations`, trimmed to the poster tile. */
export async function loadRecommendations(
  id: number,
): Promise<ReadonlyArray<Recommendation> | Unavailable> {
  'use cache';
  cacheTag(tags.series(id));
  const items = await tryApi(() =>
    apiFetch<TvSeries[]>('/series/:id/recommendations', {
      notFound: 'null',
      params: { id },
    }),
  );
  cacheLifeFor('short', items);
  if (isUnavailable(items)) {
    return items;
  }
  return (items ?? [])
    .filter((item) => !item.isAdult)
    .map((item) => ({
      color: knownColorOrEmpty(item.backdropColor),
      id: item.id,
      poster: item.posterImage,
      slug: item.slug,
      title: item.title,
    }));
}

export type ShowRating = Readonly<{ value: number; votes: number }>;

/** `GET /series/:id/rating?source=imdb`; null without a rating. */
export async function loadRating(
  id: number,
): Promise<ShowRating | null | Unavailable> {
  'use cache';
  cacheTag(tags.series(id));
  const rating = await tryApi(() =>
    apiFetch<Rating | null>('/series/:id/rating', {
      notFound: 'null',
      params: { id },
      query: { source: 'imdb' },
    }),
  );
  cacheLifeFor('short', rating);
  if (isUnavailable(rating)) {
    return rating;
  }
  return rating && rating.value > 0
    ? { value: rating.value, votes: rating.votes }
    : null;
}

/**
 * `GET /series/:id/content-rating?region=` ("15", "TV-MA"), per region. Read
 * in the viewer's region hole (request time), so a failure isn't cached.
 */
async function loadContentRating(
  id: number,
  region: string,
): Promise<string | null> {
  'use cache';
  cacheLife('medium');
  cacheTag(tags.series(id));
  const rating = await apiFetch<string | null>('/series/:id/content-rating', {
    notFound: 'null',
    params: { id },
    query: { region },
  });
  return rating || null;
}

/**
 * The meta row's age rating and the services that stream the series in a
 * region, both read at once. Throws when either read fails.
 */
export async function loadRatingAndStream(
  id: number,
  region: string,
): Promise<
  Readonly<{ rating: string | null; stream: ReadonlyArray<WatchProvider> }>
> {
  const [rating, stream] = await Promise.all([
    loadContentRating(id, region),
    loadWatchProviders(id, region),
  ]);
  return { rating, stream };
}

/**
 * The meta row's age rating and its one place to watch (`pickWhere`: the
 * viewer's own service first, else the first that streams it) in a region.
 * Throws when either read fails.
 */
export async function loadRatingAndWhere(
  id: number,
  region: string,
  services: ReadonlyArray<Pick<WatchProvider, 'id' | 'name'>>,
): Promise<Readonly<{ rating: string | null; where: Where | null }>> {
  const { rating, stream } = await loadRatingAndStream(id, region);
  return { rating, where: pickWhere({ stream }, services) };
}
