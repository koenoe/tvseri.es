import 'server-only';

import {
  type AppWelcomeSuggestions,
  type AppWelcomeTile,
  type AppWelcomeTop,
  SeriesStatesSchema,
  type TvSeries,
  type WatchProvider,
  type WelcomeList,
} from '@tvseri.es/schemas';
import { cacheTag } from 'next/cache';

import { apiFetch } from '@/lib/api/client';
import { tags } from '@/lib/cache/tags';
import {
  cacheLifeFor,
  isUnavailable,
  tryApi,
  type Unavailable,
} from '@/lib/cache/unavailable';
import { dayMonth, utcParts } from '@/lib/format/date';
import { toControlState } from '@/lib/marking/controlState';
import { readSearch } from '@/lib/search/readSearch';
import { loadTopRatedShows } from '@/lib/series/topRated';
import { loadTrendingShows } from '@/lib/series/trending';
import { serviceName } from '@/lib/watchProviders/serviceName';

import { WELCOME_COPY } from './copy';
import { mergeLists, pageOf } from './merge';
import { orderWatchingCandidates, pickWelcomeTop } from './rank';
import { welcomeStateOf } from './state';

/** A suggestion before the viewer's state: what a tile and the top pill draw */
type Candidate = Readonly<{
  backdrop: string | null;
  backdropColor: string | null;
  firstAirDate: string;
  hasAired: boolean;
  id: number;
  poster: string | null;
  slug: string;
  subline: string | null;
  title: string;
}>;

/**
 * Each service's catalogue reads this many TMDB pages (20 a page), always
 * the same number, so the merged grid has one fixed order and its pages
 * never repeat or skip a series
 */
const CATALOGUE_PAGES = 2;

/** At least this many votes before a series counts as top rated on a service */
const RATED_FLOOR = '500';

/** Minimum votes for popular service suggestions (keeps out obscure/daily filler) */
const POPULAR_VOTE_FLOOR = '100';

/** News, Reality, Soap, Talk — kept out of scripted onboarding suggestions */
const IGNORED_GENRES = '10763,10764,10766,10767';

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
  slug: series.slug,
  subline,
  title: series.title,
});

type DiscoverAnswer = Readonly<{ items: ReadonlyArray<TvSeries> }>;

/**
 * One page of a service's catalogue where the member is (TMDB's discover by
 * provider and region), most popular or best rated first. Cached on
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
  const answer = await tryApi(() =>
    apiFetch<DiscoverAnswer>('/discover', {
      query: {
        page: page > 1 ? page : undefined,
        ...(order === 'rated'
          ? {
              sort_by: 'vote_average.desc',
              'vote_count.gte': RATED_FLOOR,
            }
          : {
              'vote_count.gte': POPULAR_VOTE_FLOOR,
              without_genres: IGNORED_GENRES,
            }),
        watch_region: region,
        with_watch_providers: String(providerId),
      },
    }),
  );
  cacheLifeFor('medium', answer);
  return isUnavailable(answer) ? answer : answer.items;
}

/** The region's popular series after the services' own (`most-popular-this-month`) */
async function loadPopularShows(): Promise<
  ReadonlyArray<TvSeries> | Unavailable
> {
  'use cache';
  cacheTag(tags.home);
  const shows = await tryApi(() =>
    apiFetch<ReadonlyArray<TvSeries>>('/collection/most-popular-this-month'),
  );
  cacheLifeFor('medium', shows);
  return shows;
}

const orEmpty = <T>(value: ReadonlyArray<T> | Unavailable): ReadonlyArray<T> =>
  isUnavailable(value) ? [] : value;

/** Every service picked, its catalogue's pages as one list, the service named on each */
async function servicesCatalogue(
  providers: ReadonlyArray<WatchProvider>,
  region: string,
  order: 'popular' | 'rated',
): Promise<ReadonlyArray<Candidate>> {
  const lists = await Promise.all(
    providers.map(async (provider) => {
      const pages = await Promise.all(
        Array.from({ length: CATALOGUE_PAGES }, (_, index) =>
          loadServicePage(provider.id, region, index + 1, order),
        ),
      );
      const name = serviceName(provider);
      return pages.flatMap(orEmpty).map((series) => toCandidate(series, name));
    }),
  );
  return mergeLists(lists);
}

/** Only what has an episode out: a grid's tap answers where you're up to */
const aired = (list: ReadonlyArray<Candidate>) =>
  list.filter((candidate) => candidate.hasAired && candidate.poster);

/** Currently trending (this week) then most popular (this month), deduplicated */
async function loadHotCandidates(): Promise<ReadonlyArray<Candidate>> {
  const [trending, popular] = await Promise.all([
    loadTrendingShows(),
    loadPopularShows(),
  ]);
  return mergeLists([
    [...orEmpty(trending), ...orEmpty(popular)].map((series) =>
      toCandidate(series),
    ),
  ]);
}

/** A list's whole order; a page is cut from it */
async function candidatesOf(
  list: WelcomeList,
  providers: ReadonlyArray<WatchProvider>,
  region: string,
): Promise<ReadonlyArray<Candidate>> {
  switch (list) {
    case 'watching': {
      const [mine, hot] = await Promise.all([
        servicesCatalogue(providers, region, 'popular'),
        loadHotCandidates(),
      ]);
      return aired(orderWatchingCandidates({ hot, mine }));
    }
    case 'top-rated':
      return aired(
        orEmpty(await loadTopRatedShows()).map((series) => toCandidate(series)),
      );
    case 'trending':
      return aired(await loadHotCandidates());
    case 'on-your-services':
      return aired(await servicesCatalogue(providers, region, 'rated'));
  }
}

/**
 * Today's top series: always chosen from currently trending & popular-this-month
 * shows (so it stays relevant and changes often), preferring the first one
 * available on the member's picked services when they have any.
 */
async function topOf(
  providers: ReadonlyArray<WatchProvider>,
  region: string,
): Promise<AppWelcomeTop | null> {
  const [hot, mine] = await Promise.all([
    loadHotCandidates(),
    providers.length
      ? servicesCatalogue(providers, region, 'popular')
      : Promise.resolve<ReadonlyArray<Candidate>>([]),
  ]);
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
}

/** The member's state of each tile, worded; a failed read leaves them unpicked */
export async function readWelcomeStates(
  accessToken: string,
  ids: ReadonlyArray<number>,
): Promise<ReadonlyMap<number, AppWelcomeTile['state']>> {
  if (ids.length === 0) {
    return new Map();
  }
  try {
    const { states } = await apiFetch('/me/series-states', {
      accessToken,
      query: { ids: ids.join(',') },
      schema: SeriesStatesSchema,
    });
    return new Map(
      ids.map((id) => {
        const state = states[String(id)];
        return [id, state ? welcomeStateOf(toControlState(state)) : null];
      }),
    );
  } catch {
    return new Map();
  }
}

const premiereOf = (candidate: Candidate): string | null => {
  if (candidate.hasAired || !candidate.firstAirDate) {
    return null;
  }
  const date = new Date(candidate.firstAirDate);
  return Number.isNaN(date.getTime()) ? null : dayMonth(utcParts(date));
};

const toTile = (
  candidate: Candidate,
  state: AppWelcomeTile['state'],
): AppWelcomeTile => ({
  backdropColor: candidate.backdropColor,
  poster: candidate.poster,
  premiere: premiereOf(candidate),
  seriesId: candidate.id,
  slug: candidate.slug,
  state,
  subline: candidate.subline,
  title: candidate.title,
});

type Viewer = Readonly<{
  accessToken: string;
  providers: ReadonlyArray<WatchProvider>;
  region: string;
}>;

/**
 * One page of a step's grid with the member's state on each tile: their
 * services' catalogues (each in turn), then what's popular where they are;
 * or a search. `top` rides on the watching list's first page.
 */
export async function loadWelcomeSuggestions(
  viewer: Viewer,
  request: Readonly<{ list: WelcomeList; page: number } | { q: string }>,
): Promise<AppWelcomeSuggestions> {
  if ('q' in request) {
    const results = await readSearch(request.q);
    const candidates = results.series.map(
      (series): Candidate => ({
        backdrop: null,
        backdropColor: null,
        firstAirDate: '',
        hasAired: series.hasAired ?? true,
        id: series.id,
        poster: series.posterImage || null,
        slug: series.slug,
        subline: series.releaseYear || null,
        title: series.title,
      }),
    );
    const states = await readWelcomeStates(
      viewer.accessToken,
      candidates.map((candidate) => candidate.id),
    );
    return {
      items: candidates.map((candidate) =>
        toTile(candidate, states.get(candidate.id) ?? null),
      ),
      nextPage: null,
      top: null,
    };
  }
  const { list, page } = request;
  const [all, top] = await Promise.all([
    candidatesOf(list, viewer.providers, viewer.region),
    list === 'watching' && page === 1
      ? topOf(viewer.providers, viewer.region)
      : null,
  ]);
  const { items, nextPage } = pageOf(all, page);
  const states = await readWelcomeStates(
    viewer.accessToken,
    items.map((candidate) => candidate.id),
  );
  return {
    items: items.map((candidate) =>
      toTile(candidate, states.get(candidate.id) ?? null),
    ),
    nextPage,
    top,
  };
}

/** Today's top series alone: the services step, before any grid is asked */
export const loadWelcomeTop = (
  providers: ReadonlyArray<WatchProvider>,
  region: string,
) => topOf(providers, region);
