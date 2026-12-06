import 'server-only';

import type { AppSeries, SeriesDetails } from '@tvseri.es/schemas';
import { formatGrouped, plural } from '@tvseri.es/utils';

import { isUnavailable } from '@/lib/cache/unavailable';
import { formatScore, formatVotes } from '@/lib/format/rating';
import { seriesSeasons } from '@/lib/format/status';
import { seedFactsOf } from '@/lib/marking/seasonInfo';
import { seedToBase } from '@/lib/marking/state';
import { peopleCount } from '@/lib/series/castAndCrew';
import { panelRows } from '@/lib/series/episodes/panelRows';
import { informationItems } from '@/lib/series/infoFacts';
import { loadRuntimes } from '@/lib/series/loaders';
import {
  loadCast,
  loadKeywords,
  loadRating,
  loadRecommendations,
  type ShowCast,
} from '@/lib/series/pageLoaders';
import { NO_RUNTIMES } from '@/lib/series/progress/progressLine';
import { toShowSummary } from '@/lib/series/showSummary';

/** The hero's meta line (`HeroMeta`): the year, the aired seasons, the genres */
function factsOf(series: SeriesDetails): AppSeries['facts'] {
  const { airedSeasons } = seriesSeasons(series);
  const genres = series.genres.map((genre) => genre.name).join(', ');
  return [
    series.releaseYear,
    airedSeasons > 0 ? plural(airedSeasons, 'season') : '',
    genres,
  ].filter(Boolean);
}

/** The phone's face stack and its "+N" (`CastStack`) */
function castOf(cast: ShowCast): AppSeries['cast'] {
  if (cast.castCount === 0) {
    return null;
  }
  const rest = cast.peopleCount - cast.stack.length;
  return {
    faces: cast.stack.map(({ id, image, name, role }) => ({
      id,
      image,
      name,
      role,
    })),
    label: `All cast and crew, ${peopleCount(cast.peopleCount)}`,
    more: rest > 0 ? `+${formatGrouped(rest)}` : null,
  };
}

/** The season menu for everyone (`panelRows`, no personal state) */
function seasonsOf(series: SeriesDetails): AppSeries['seasons'] {
  const show = toShowSummary(series);
  const view = seedToBase({ ...seedFactsOf(series), seriesId: series.id });
  return panelRows(show, view, null, undefined, false).map((row) => ({
    name: row.name,
    number: row.seasonNumber,
    sub: row.sub,
  }));
}

/** The IMDb badge (`ImdbRating`): rated, or greyed out with its link */
function imdbOf(
  imdbId: string | null,
  rating: Awaited<ReturnType<typeof loadRating>>,
): AppSeries['imdb'] {
  const rated = rating && !isUnavailable(rating) ? rating : null;
  if (!rated && !imdbId) {
    return null;
  }
  return {
    rating: rated
      ? {
          value: formatScore(rated.value),
          votes: rated.votes > 0 ? formatVotes(rated.votes) : '',
        }
      : null,
    url: imdbId ? `https://www.imdb.com/title/${imdbId}/` : null,
  };
}

/**
 * The series page for everyone, from the page's own cached reads, all at
 * once. A part that didn't load is empty; the page still answers.
 */
export async function toAppSeries(series: SeriesDetails): Promise<AppSeries> {
  const [cast, keywords, rating, recommendations, runtimes] = await Promise.all(
    [
      loadCast(series.id, series.createdBy),
      loadKeywords(series.id),
      loadRating(series.id),
      loadRecommendations(series.id),
      loadRuntimes(series.id),
    ],
  );
  return {
    art: {
      backdrop: series.backdropImage ?? '',
      backdropColor: series.backdropColor,
      logo: series.titleTreatmentImage ?? '',
      poster: series.posterImage,
    },
    cast: isUnavailable(cast) ? null : castOf(cast),
    creators: series.createdBy.map(({ id, name }) => ({ id, name })),
    description: series.description ?? '',
    facts: factsOf(series),
    id: series.id,
    imdb: imdbOf(series.externalIds?.imdbId ?? null, rating),
    information: informationItems(
      series,
      isUnavailable(runtimes) ? NO_RUNTIMES : runtimes,
    ),
    keywords: isUnavailable(keywords) ? [] : keywords.map(({ name }) => name),
    recommendations: isUnavailable(recommendations)
      ? []
      : recommendations.map(({ id, poster, title }) => ({ id, poster, title })),
    seasons: seasonsOf(series),
    slug: series.slug,
    title: series.title,
  };
}
