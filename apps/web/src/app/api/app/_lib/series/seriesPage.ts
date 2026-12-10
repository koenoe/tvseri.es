import 'server-only';

import type { AppSeries, Keyword, SeriesDetails } from '@tvseri.es/schemas';
import { formatGrouped, plural } from '@tvseri.es/utils';

import {
  isUnavailable,
  UNAVAILABLE,
  type Unavailable,
} from '@/lib/cache/unavailable';
import { formatScore, formatVotes, ratedLabel } from '@/lib/format/rating';
import { seriesSeasons } from '@/lib/format/status';
import {
  FIRST_TRACKING_WORDS,
  firstTrackingQuestion,
} from '@/lib/marking/firstTracking';
import { seedFactsOf } from '@/lib/marking/seasonInfo';
import { seedToBase } from '@/lib/marking/state';
import type { SeriesBase } from '@/lib/marking/types';
import externalHref from '@/lib/routing/externalHref';
import { keywordLandingPath, landingPathFor } from '@/lib/routing/landingPath';
import { waitOffer } from '@/lib/series/bingeCopy';
import { peopleCount } from '@/lib/series/castAndCrew';
import { panelRows } from '@/lib/series/episodes/panelRows';
import { informationItems, nextSeasonFact } from '@/lib/series/infoFacts';
import {
  loadCast,
  loadKeywords,
  loadRating,
  loadRatingAndWhere,
  loadRecommendations,
  type ShowCast,
} from '@/lib/series/pageLoaders';
import { nextAirOf, visitorLine } from '@/lib/series/progress/progressLine';
import { toShowSummary } from '@/lib/series/showSummary';

import { degradedIf } from '../appRoute';
import { landingLink } from '../discover/landingLink';
import { factsOf } from '../home/homeTile';
import { seriesFactsOf } from './viewerParts';

/**
 * The hero's meta line (`HeroMeta`): the year, the aired seasons, the
 * genres, each with its kind, for its icon
 */
function metaOf(series: SeriesDetails): AppSeries['meta'] {
  const { airedSeasons } = seriesSeasons(series);
  const genres = series.genres.map((genre) => genre.name).join(', ');
  return factsOf(
    ['date', series.releaseYear],
    ['seasons', airedSeasons > 0 ? plural(airedSeasons, 'season') : ''],
    ['genres', genres],
  ).meta;
}

/** The meta line's genres one by one, as `HeroMeta` links them */
const genresOf = ({ genres }: SeriesDetails): AppSeries['genres'] =>
  genres.map((genre) =>
    landingLink(genre.name, landingPathFor('genre', genre.id)),
  );

/** Storyline's chips, as `Keywords` links them */
const keywordsOf = (keywords: ReadonlyArray<Keyword>): AppSeries['keywords'] =>
  keywords.map((keyword) =>
    landingLink(keyword.name, keywordLandingPath(Number(keyword.id))),
  );

/** Information's facts, each with its words as the page links them */
const informationOf = (
  series: SeriesDetails,
  runtimes: Parameters<typeof informationItems>[1],
): AppSeries['information'] =>
  informationItems(series, runtimes).map(({ label, parts, value }) => ({
    label,
    parts: parts.map(({ href, text }) => landingLink(text, href)),
    value,
  }));

const STACK_SIZE = 5;

/** The phone's face stack and its "+N" (`CastStack`) */
function castOf(cast: ShowCast): AppSeries['cast'] {
  if (cast.castCount === 0) {
    return null;
  }
  let chosen = cast.stack;
  if (chosen.length < Math.min(STACK_SIZE, cast.faces.length)) {
    const have = new Set(chosen.map((person) => person.id));
    chosen = [
      ...chosen,
      ...cast.faces.filter((person) => !have.has(person.id)),
    ].slice(0, STACK_SIZE);
  }
  const rest = cast.peopleCount - chosen.length;
  return {
    faces: chosen.map(({ id, image, name, role }) => ({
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
function seasonsOf(
  series: SeriesDetails,
  view: SeriesBase,
): AppSeries['seasons'] {
  const show = toShowSummary(series);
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

/**
 * The hero's progress line as `ProgressBar` draws it signed out
 * (`visitorLine`): the empty bar, the series' size in the line's place and
 * the button's label
 */
function progressOf(
  series: SeriesDetails,
  view: SeriesBase,
  { binge, runtimes }: Awaited<ReturnType<typeof seriesFactsOf>>,
): AppSeries['progress'] {
  const { label, line, size } = visitorLine(view, {
    binge,
    next: nextAirOf(series),
    runtimes,
  });
  return { aired: line.aired, airing: line.airing, facts: [...size], label };
}

/**
 * The "Seen … before?" card's words (`PromptCard`); none before the
 * premiere, as the hero leaves it out
 */
function promptOf(series: SeriesDetails): AppSeries['prompt'] {
  return series.hasAired
    ? { ...FIRST_TRACKING_WORDS, question: firstTrackingQuestion(series.title) }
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

type RatingAndWhere = Awaited<ReturnType<typeof loadRatingAndWhere>>;

/**
 * The meta row's age rating and service as a visitor sees them in
 * `region` (`RatingAndProvider`, no services of their own); both null when
 * they can't be read, as the web draws nothing then (`Unavailable`, so the
 * answer is kept only briefly)
 */
const ratingAndWhereIn = (
  seriesId: number,
  region: string,
): Promise<RatingAndWhere | Unavailable> =>
  loadRatingAndWhere(seriesId, region, []).catch((error: unknown) => {
    console.error('[app series] age rating and where to watch failed', error);
    return UNAVAILABLE;
  });

function contentRatingOf(
  found: RatingAndWhere | Unavailable,
): AppSeries['contentRating'] {
  return !isUnavailable(found) && found.rating
    ? { label: ratedLabel(found.rating), value: found.rating }
    : null;
}

function providerOf(
  found: RatingAndWhere | Unavailable,
): AppSeries['provider'] {
  const where = isUnavailable(found) ? null : found.where;
  return where
    ? {
        kind: where.kind,
        label: where.text,
        logo: where.logo,
        name: where.name,
      }
    : null;
}

/**
 * The series page for everyone in a region (the age rating's and the
 * service's), from the page's own cached reads, all at once. A part that
 * didn't load is empty; the page still answers, `degraded` (so the app keeps
 * a whole copy it holds) and kept by the CDN only for the outage life.
 */
export async function toAppSeries(
  series: SeriesDetails,
  region: string,
): Promise<AppSeries> {
  const [cast, keywords, rating, recommendations, facts, ratingAndWhere] =
    await Promise.all([
      loadCast(series.id, series.createdBy),
      loadKeywords(series.id),
      loadRating(series.id),
      loadRecommendations(series.id),
      seriesFactsOf(series),
      ratingAndWhereIn(series.id, region),
    ]);
  const meta = metaOf(series);
  // the visitor's view: the seasons, nothing watched (`getViewerSeed`)
  const view = seedToBase({ ...seedFactsOf(series), seriesId: series.id });
  const degraded =
    facts.degraded ||
    [cast, keywords, rating, recommendations, ratingAndWhere].some(
      isUnavailable,
    );
  const answer: AppSeries = {
    art: {
      backdrop: series.backdropImage ?? '',
      backdropColor: series.backdropColor,
      logo: series.titleTreatmentImage ?? '',
      poster: series.posterImage,
    },
    cast: isUnavailable(cast) ? null : castOf(cast),
    castFailed: isUnavailable(cast),
    contentRating: contentRatingOf(ratingAndWhere),
    creators: series.createdBy.map(({ id, name }) => ({ id, name })),
    degraded,
    description: series.description ?? '',
    facts: meta.map(({ text }) => text),
    genres: genresOf(series),
    id: series.id,
    imdb: imdbOf(series.externalIds?.imdbId ?? null, rating),
    information: informationOf(series, facts.runtimes),
    keywords: isUnavailable(keywords) ? [] : keywordsOf(keywords),
    meta,
    network: networkOf(series),
    nextSeason: series.nextSeason
      ? (nextSeasonFact(series.nextSeason).detail ?? null)
      : null,
    progress: progressOf(series, view, facts),
    prompt: promptOf(series),
    provider: providerOf(ratingAndWhere),
    recommendations: isUnavailable(recommendations)
      ? []
      : recommendations.map(({ color, id, poster, title }) => ({
          color,
          id,
          poster,
          title,
        })),
    recommendationsFailed: isUnavailable(recommendations),
    seasons: seasonsOf(series, view),
    slug: series.slug,
    title: series.title,
    wait: facts.binge
      ? { offer: waitOffer(facts.binge), season: facts.binge.season }
      : null,
    website: externalHref(series.website),
  };
  return degradedIf(answer, degraded);
}
