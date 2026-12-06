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

/**
 * The hero's meta line (`HeroMeta`): the year, the aired seasons, the
 * genres, each with its kind, for its icon
 */
function metaOf(series: SeriesDetails): AppSeries['meta'] {
  const { airedSeasons } = seriesSeasons(series);
  const genres = series.genres.map((genre) => genre.name).join(', ');
  const facts = [
    ['date', series.releaseYear],
    ['seasons', airedSeasons > 0 ? plural(airedSeasons, 'season') : ''],
    ['genres', genres],
  ] as const;
  return facts.flatMap(([kind, text]) => (text ? [{ kind, text }] : []));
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

/**
 * The season menu for everyone (`panelRows`, no personal state: the airing
 * day and the announced year stay, as the web's signed-out menu has them)
 */
function seasonsOf(series: SeriesDetails): AppSeries['seasons'] {
  const show = toShowSummary(series);
  const view = seedToBase({ ...seedFactsOf(series), seriesId: series.id });
  return panelRows(show, view, null, undefined, false).map((row) => ({
    label: row.aria,
    name: row.name,
    number: row.seasonNumber,
    state: row.state.text,
    sub: row.sub,
    tone: row.state.tone,
  }));
}

/**
 * The Information block's network (`Network`): its logo white unless the
 * API found it can't be whitened (`logoSilhouette` false)
 */
function networkOf({ network }: SeriesDetails): AppSeries['network'] {
  return network
    ? {
        id: network.id,
        logo: network.logo,
        name: network.name,
        silhouette: network.logoSilhouette !== false,
      }
    : null;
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
  const meta = metaOf(series);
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
    facts: meta.map(({ text }) => text),
    id: series.id,
    imdb: imdbOf(series.externalIds?.imdbId ?? null, rating),
    information: informationItems(
      series,
      isUnavailable(runtimes) ? NO_RUNTIMES : runtimes,
    ),
    keywords: isUnavailable(keywords) ? [] : keywords.map(({ name }) => name),
    meta,
    network: networkOf(series),
    recommendations: isUnavailable(recommendations)
      ? []
      : recommendations.map(({ id, poster, title }) => ({ id, poster, title })),
    seasons: seasonsOf(series),
    slug: series.slug,
    title: series.title,
  };
}
