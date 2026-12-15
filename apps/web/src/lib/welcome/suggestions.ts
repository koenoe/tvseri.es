import 'server-only';

import type {
  AppWelcomeSuggestions,
  AppWelcomeTile,
  AppWelcomeTop,
  TvSeries,
  WatchProvider,
} from '@tvseri.es/schemas';
import { cacheTag } from 'next/cache';
import * as v from 'valibot';

import { apiFetch } from '@/lib/api/client';
import { tags } from '@/lib/cache/tags';
import {
  cacheLifeFor,
  isUnavailable,
  tryApi,
  type Unavailable,
} from '@/lib/cache/unavailable';
import { discoverQueryString } from '@/lib/discover/data/discover';
import { dayMonth, utcParts } from '@/lib/format/date';
import { topPicksPool } from '@/lib/home/loaders';
import { readSearchAs } from '@/lib/search/readSearch';
import { loadTopRatedShows } from '@/lib/series/topRated';
import { loadTrendingShows } from '@/lib/series/trending';
import { loadRegionProviders } from '@/lib/watchProviders/regionProviders';
import { serviceName } from '@/lib/watchProviders/serviceName';

import { WELCOME_COPY } from './copy';
import { mergeLists, pageOf } from './merge';
import { orderWatchingCandidates, pickWelcomeTop } from './rank';
import type { WelcomeScope, WelcomeSuggestionsQuery } from './suggestionsQuery';

/** A suggestion as a tile and the top pill draw it */
type Candidate = Readonly<{
  backdrop: string | null;
  backdropColor: string | null;
  firstAirDate: string;
  hasAired: boolean;
  id: number;
  poster: string | null;
  seasons: number | null;
  slug: string;
  subline: string | null;
  title: string;
}>;

/**
 * The services whose catalogues a grid reads: the first ones in the
 * region's own order (TMDB's display priority), so a member with many
 * saved services costs no more than this many reads per page of TMDB
 */
export const MAX_CATALOGUE_PROVIDERS = 6;

/**
 * Each service's catalogue reads this many TMDB pages (20 a page), whatever
 * page of the grid is asked, so the merged grid has one fixed order and its
 * pages never repeat or skip a series
 */
export const CATALOGUE_PAGES = 2;

/** At least this many votes before a series counts as top rated on a service */
const RATED_FLOOR = '500';

/** Minimum votes for popular service suggestions (keeps out obscure/daily filler) */
const POPULAR_VOTE_FLOOR = '100';

/** News, Reality, Soap, Talk — kept out of scripted onboarding suggestions */
const IGNORED_GENRES = '10763,10764,10766,10767';

/**
 * Whether a read behind an answer failed. The answer is public, so one
 * built over a gap must not be kept for its whole life (`degraded`).
 */
function gaps() {
  let failed = false;
  return {
    fail() {
      failed = true;
    },
    get failed() {
      return failed;
    },
    orEmpty<T>(value: ReadonlyArray<T> | Unavailable): ReadonlyArray<T> {
      if (isUnavailable(value)) {
        failed = true;
        return [];
      }
      return value;
    },
  };
}

type Gaps = ReturnType<typeof gaps>;

const toCandidate = (
  series: TvSeries,
  subline: string | null = null,
): Candidate => ({
  backdrop: series.backdropImage || null,
  backdropColor: series.backdropColor || null,
  firstAirDate: series.firstAirDate,
  hasAired: series.hasAired,
  id: series.id,
  poster: series.posterImage || null,
  // only when the source carries it; the card reads the rest when it opens
  seasons: series.numberOfSeasons > 0 ? series.numberOfSeasons : null,
  slug: series.slug,
  subline,
  title: series.title,
});

type DiscoverAnswer = Readonly<{ items: ReadonlyArray<TvSeries> }>;

/**
 * One page of a service's catalogue where the member is (TMDB's discover by
 * provider and region), most popular or best rated first. The query is
 * discover's canonical one, so it shares the API's CDN key. Cached on
 * `medium`, as the API keeps discover; an outage only for its own life.
 */
async function loadServicePage(
  providerId: number,
  region: string,
  page: number,
  order: 'popular' | 'rated',
): Promise<ReadonlyArray<TvSeries> | Unavailable> {
  'use cache';
  cacheTag(tags.discover);
  const query = discoverQueryString(
    order === 'rated'
      ? {
          sort_by: 'vote_average.desc',
          'vote_count.gte': RATED_FLOOR,
          watch_region: region,
          with_watch_providers: String(providerId),
        }
      : {
          'vote_count.gte': POPULAR_VOTE_FLOOR,
          watch_region: region,
          with_watch_providers: String(providerId),
          without_genres: IGNORED_GENRES,
        },
  );
  const answer = await tryApi(() =>
    apiFetch<DiscoverAnswer>('/discover', {
      query: {
        ...Object.fromEntries(new URLSearchParams(query)),
        page: page > 1 ? page : undefined,
      },
    }),
  );
  cacheLifeFor('medium', answer);
  return isUnavailable(answer) ? answer : answer.items;
}

/**
 * The region's services among `ids`, in the region's order (TMDB's display
 * priority): any spelling of one set is the same list; an id the region
 * doesn't list is dropped. Throws when the region's list can't be read.
 */
export async function servicesIn(
  region: string,
  ids: ReadonlyArray<number>,
): Promise<ReadonlyArray<WatchProvider>> {
  if (ids.length === 0) {
    return [];
  }
  const picked = new Set(ids);
  const listed = await loadRegionProviders(region);
  return listed.filter((provider) => picked.has(provider.id));
}

/** The services whose catalogues a grid reads: the region's first few */
async function catalogueServices(
  scope: WelcomeScope,
  reads: Gaps,
): Promise<ReadonlyArray<WatchProvider>> {
  try {
    const services = await servicesIn(scope.region, scope.services);
    return services.slice(0, MAX_CATALOGUE_PROVIDERS);
  } catch {
    reads.fail();
    return [];
  }
}

/** Every service picked, its catalogue's pages as one list, the service named on each */
async function servicesCatalogue(
  providers: ReadonlyArray<WatchProvider>,
  region: string,
  order: 'popular' | 'rated',
  reads: Gaps,
): Promise<ReadonlyArray<Candidate>> {
  const lists = await Promise.all(
    providers.map(async (provider) => {
      const results = await Promise.all(
        Array.from({ length: CATALOGUE_PAGES }, (_, index) =>
          loadServicePage(provider.id, region, index + 1, order),
        ),
      );
      const name = serviceName(provider);
      return results
        .flatMap(reads.orEmpty)
        .map((series) => toCandidate(series, name));
    }),
  );
  return mergeLists(lists);
}

/** Only what has an episode out: a grid's tap answers where you're up to */
const aired = (list: ReadonlyArray<Candidate>) =>
  list.filter((candidate) => candidate.hasAired && candidate.poster);

/**
 * Currently trending (this week) then most popular (this month, Home's own
 * read), deduplicated
 */
async function loadHotCandidates(
  reads: Gaps,
): Promise<ReadonlyArray<Candidate>> {
  const month = new Date().toISOString().slice(0, 7);
  const [trending, popular] = await Promise.all([
    loadTrendingShows(),
    topPicksPool(month),
  ]);
  return mergeLists([
    [...reads.orEmpty(trending), ...reads.orEmpty(popular)].map((series) =>
      toCandidate(series),
    ),
  ]);
}

const topFromCandidates = (
  hot: ReadonlyArray<Candidate>,
  mine: ReadonlyArray<Candidate>,
): AppWelcomeTop | null => {
  const pick = pickWelcomeTop({ hot, mine });
  if (!pick?.candidate.backdrop) {
    return null;
  }
  return {
    backdrop: pick.candidate.backdrop,
    backdropColor: pick.candidate.backdropColor,
    label: pick.onServices ? WELCOME_COPY.top.mine : WELCOME_COPY.top.region,
    seriesId: pick.candidate.id,
    title: pick.candidate.title,
  };
};

const premiereOf = (candidate: Candidate): string | null => {
  if (candidate.hasAired || !candidate.firstAirDate) {
    return null;
  }
  const date = new Date(candidate.firstAirDate);
  return Number.isNaN(date.getTime()) ? null : dayMonth(utcParts(date));
};

/** A public tile: `state` is the viewer's layer (`readWelcomeStates`), never here */
const toTile = (candidate: Candidate): AppWelcomeTile => ({
  backdropColor: candidate.backdropColor,
  poster: candidate.poster,
  premiere: premiereOf(candidate),
  seasons: candidate.seasons,
  seriesId: candidate.id,
  slug: candidate.slug,
  state: null,
  subline: candidate.subline,
  title: candidate.title,
});

/** A public answer, and whether a read behind it failed */
export type Suggested = Readonly<{
  answer: AppWelcomeSuggestions;
  degraded: boolean;
}>;

/** A search's series, with the air date an unaired one's premiere is worded from */
const WelcomeSearchSchema = v.object({
  series: v.array(
    v.object({
      firstAirDate: v.optional(v.string()),
      hasAired: v.optional(v.boolean()),
      id: v.number(),
      posterImage: v.string(),
      releaseYear: v.string(),
      slug: v.string(),
      title: v.string(),
    }),
  ),
});

/** A search over every series: titles and release year, no seasons read */
async function searchSuggestions(q: string): Promise<Suggested> {
  const results = await readSearchAs(q, WelcomeSearchSchema);
  const items = results.series.map((series) =>
    toTile({
      backdrop: null,
      backdropColor: null,
      firstAirDate: series.firstAirDate ?? '',
      hasAired: series.hasAired ?? true,
      id: series.id,
      poster: series.posterImage || null,
      seasons: null,
      slug: series.slug,
      subline: series.releaseYear || null,
      title: series.title,
    }),
  );
  return { answer: { items, nextPage: null, top: null }, degraded: false };
}

/** A list's whole order, and today's top on the watching list */
async function listOrder(
  request: Extract<WelcomeSuggestionsQuery, { list: string }>,
  reads: Gaps,
): Promise<
  Readonly<{ all: ReadonlyArray<Candidate>; top: AppWelcomeTop | null }>
> {
  const { list, region } = request;
  switch (list) {
    case 'top-rated':
      return {
        all: aired(
          reads.orEmpty(await loadTopRatedShows()).map((s) => toCandidate(s)),
        ),
        top: null,
      };
    case 'trending':
      return { all: aired(await loadHotCandidates(reads)), top: null };
    case 'on-your-services': {
      const providers = await catalogueServices(request, reads);
      return {
        all: aired(await servicesCatalogue(providers, region, 'rated', reads)),
        top: null,
      };
    }
    case 'watching': {
      const { all, top } = await watchingOrder(request, reads);
      return { all, top: request.page === 1 ? top : null };
    }
  }
}

/**
 * The watching grid's whole order and today's top from the same reads:
 * trending and popular series on the services first, then the rest of
 * their catalogues, then the rest of what's popular
 */
async function watchingOrder(scope: WelcomeScope, reads: Gaps) {
  const providers = await catalogueServices(scope, reads);
  const [mine, hot] = await Promise.all([
    servicesCatalogue(providers, scope.region, 'popular', reads),
    loadHotCandidates(reads),
  ]);
  return {
    all: aired(orderWatchingCandidates({ hot, mine })),
    top: topFromCandidates(hot, mine),
  };
}

/**
 * One page of a step's grid for a region and a set of services: their
 * catalogues (each in turn), then what's popular; or a search. The same
 * for everyone who asks the same, so the CDN keeps it; the viewer's
 * states come on top (`readWelcomeStates`). `top` rides on the watching
 * list's first page.
 */
export async function loadWelcomeSuggestions(
  request: WelcomeSuggestionsQuery,
): Promise<Suggested> {
  if ('q' in request) {
    return searchSuggestions(request.q);
  }
  const reads = gaps();
  const { all, top } = await listOrder(request, reads);
  const { items, nextPage } = pageOf(all, request.page);
  return {
    answer: { items: items.map(toTile), nextPage, top },
    degraded: reads.failed,
  };
}

/**
 * Today's top series: always one trending or popular this month (so it
 * changes often), the first on the member's services when one is; the
 * same pick as the watching grid's first page, from the same cached reads
 */
export async function loadWelcomeTop(
  providers: ReadonlyArray<Pick<WatchProvider, 'id'>>,
  region: string,
): Promise<AppWelcomeTop | null> {
  const scope = { region, services: providers.map((provider) => provider.id) };
  return (await watchingOrder(scope, gaps())).top;
}
