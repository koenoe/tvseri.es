import 'server-only';

import { HOME_MOMENTS_VERSION } from '@tvseri.es/constants';
import type {
  BingeWalls,
  Feature,
  FeatureOfTheDay,
  NewThisWeek,
  Premieres,
  ToyOfTheDay,
  TvSeries,
} from '@tvseri.es/schemas';
import {
  featureKindOfDay,
  isoWeekOf,
  rotationIndex,
  type ToyKind,
  todayUtc,
  toyKindOfDay,
} from '@tvseri.es/utils';
import { cacheLife, cacheTag } from 'next/cache';

import { apiFetch } from '@/lib/api/client';
import { tags } from '@/lib/cache/tags';
import {
  cacheLifeFor,
  isStandIn,
  isUnavailable,
  tryApi,
  type Unavailable,
} from '@/lib/cache/unavailable';
import { untilUtcMidnight } from '@/lib/cache/untilUtcMidnight';
import { loadTopRatedShows } from '@/lib/series/topRated';
import { loadTrendingShows } from '@/lib/series/trending';

import { bingeChoices } from './bingeChoices';
import { apiDate } from './day';
import { onDay } from './premiereDays';
import {
  type HomeRows,
  planHome,
  type SharedSources,
  SPOTLIGHT_COUNT,
} from './rows';

/**
 * The shared half of the home page: the same for
 * everyone, prerendered into the static shell and served from the CDN; each
 * loader revalidates on its CACHE_LIFE profile. A loader never throws: a failed API read is `Unavailable` with
 * `cacheLife('unavailable')` (revalidated after 30 s): the section's failed-row
 * state is baked into the page, which regenerates on a visit 30 s on until the API
 * answers.
 *
 * No show twice on Home (`rows.ts`): the loaders here are the raw reads,
 * and `getSharedRows` plans the signed-out page from them once, cached. A
 * signed-in viewer's rows are planned per request from the same reads
 * (`_home/data/viewer.ts`).
 *
 * Content of the day takes the day as an argument (`getHomeDay()`, UTC), so
 * every instance shows the same "of the day" and a new day is a new entry.
 */

type Shows = ReadonlyArray<TvSeries>;

/**
 * Today (UTC, `YYYY-MM-DD`): the entry turns over at midnight
 * (`untilUtcMidnight`, the one life that isn't a CACHE_LIFE profile). It is
 * Home's shortest life, so the page regenerates about 8 times a day, and
 * names the new day by 00:15 at the latest.
 */
export async function getHomeDay(): Promise<string> {
  'use cache';
  const now = new Date();
  cacheLife(untilUtcMidnight(now));
  cacheTag(tags.home);
  return todayUtc(now.getTime());
}

export async function getSpotlight(): Promise<
  ReadonlyArray<TvSeries> | Unavailable
> {
  'use cache';
  cacheTag(tags.home);
  const items = await loadTrendingShows();
  cacheLifeFor('list', items);
  if (isUnavailable(items)) {
    return items;
  }
  return items
    .filter((item) => Boolean(item.backdropImage))
    .slice(0, SPOTLIGHT_COUNT);
}

/**
 * The spotlight's first slide colour: Home's page colour in the server HTML
 * (the slideshow follows its slides from there); none while the spotlight
 * is unavailable.
 */
export async function getSpotlightColor(): Promise<string | undefined> {
  const items = await getSpotlight();
  return isUnavailable(items) ? undefined : items[0]?.backdropColor;
}

/**
 * "Top Picks for {month}": the most popular this month (30, for the 20 the
 * row draws after the spotlight). Keyed by month (`YYYY-MM`), so a new
 * month is a new list. The welcome's popular series read it too, so a new
 * member's first Home finds it warm.
 */
export async function topPicksPool(
  month: string,
): Promise<Shows | Unavailable> {
  'use cache';
  cacheTag(tags.home, tags.homeMonth(month));
  const items = await tryApi(() =>
    apiFetch<TvSeries[]>('/collection/most-popular-this-month'),
  );
  cacheLifeFor('short', items);
  return items;
}

/**
 * "Can't decide? Let us pick": the all-time top rated with a poster, from
 * a different start each day (date-pure). The deck deals the first seven
 * no row above draws (signed in: new to the viewer, `rows.ts`); Roll again
 * picks among them on the client.
 */
async function pickPool(day: string): Promise<Shows | Unavailable> {
  'use cache';
  cacheTag(tags.home);
  const pool = await loadTopRatedShows();
  cacheLifeFor('short', pool);
  if (isUnavailable(pool)) {
    return pool;
  }
  const candidates = pool.filter((item) => Boolean(item.posterImage));
  const start = rotationIndex(day, candidates.length, 'home-pick-one');
  return candidates.map(
    (_, index) => candidates[(start + index) % candidates.length]!,
  );
}

/**
 * "Hidden gems": rated 8 or more by 50 to 1,000 voters, first aired
 * in the last ten years. A different set each ISO week (UTC),
 * never last week's; the API picks it from its cached pool and keeps it in
 * its Cache table under the week, so the URL (one CDN key) changes weekly.
 */
async function hiddenGemsPool(week: string): Promise<Shows | Unavailable> {
  'use cache';
  cacheTag(tags.home);
  const gems = await tryApi(() =>
    apiFetch<TvSeries[]>('/home/hidden-gems', { query: { week } }),
  );
  cacheLifeFor('medium', gems);
  return isUnavailable(gems)
    ? gems
    : gems.filter((item) => Boolean(item.posterImage));
}

/**
 * The API's query for a moment of `day`: the day itself, or (the dev
 * preview of a day outside the API's window, `apiDate`) today's build of the
 * kind that day plans (`?kind=`)
 */
const momentQuery = (day: string, planned: string, version: number) => {
  const date = apiDate(day);
  return date === day
    ? { date, v: version }
    : { date, kind: planned, v: version };
};

/**
 * A day build's life: its profile, or only the outage life when the read
 * failed or answered with another day's build (the API's stand-in)
 */
const cacheLifeForDayBuild = (
  profile: 'medium' | 'short',
  answer: Readonly<{ date: string }> | null | Unavailable,
  date: string,
) => {
  const standIn = !isUnavailable(answer) && !!answer && isStandIn(answer, date);
  cacheLifeFor(standIn ? 'unavailable' : profile, answer);
};

/** The Countdown counts from the page's day too */
const featureOnDay = (feature: Feature, day: string): Feature =>
  feature.kind === 'countdown'
    ? { ...feature, premieres: onDay(feature.premieres, day) }
    : feature;

/**
 * The feature of the day (the Countdown takes the slot when it's due).
 * `null`: nothing today (the API's cached 404). Asked and cached with the
 * moments' version (`HOME_MOMENTS_VERSION`), so a change in what a day draws
 * misses every older copy: the CDN's (`?v=`) and this loader's.
 */
export const getFeature = (day: string) =>
  featureOfDay(day, HOME_MOMENTS_VERSION);

async function featureOfDay(
  day: string,
  version: number,
): Promise<FeatureOfTheDay | null | Unavailable> {
  'use cache';
  cacheTag(tags.home);
  const query = momentQuery(day, featureKindOfDay(day), version);
  const result = await tryApi(() =>
    apiFetch<FeatureOfTheDay>('/home/feature', { notFound: 'null', query }),
  );
  cacheLifeForDayBuild('medium', result, query.date);
  if (isUnavailable(result)) {
    return result;
  }
  return result && { ...result, feature: featureOnDay(result.feature, day) };
}

/**
 * The toy of the day (signed in, If you liked X may take it:
 * `isIfYouLikedDay`); asked
 * and cached with the moments' version, as the feature
 */
export const getToy = (day: string) => toyOfDay(day, HOME_MOMENTS_VERSION);

async function toyOfDay(
  day: string,
  version: number,
): Promise<ToyOfTheDay | null | Unavailable> {
  'use cache';
  cacheTag(tags.home);
  const query = momentQuery(day, toyKindOfDay(day), version);
  const result = await tryApi(() =>
    apiFetch<ToyOfTheDay>('/home/toy', { notFound: 'null', query }),
  );
  cacheLifeForDayBuild('medium', result, query.date);
  return result;
}

/**
 * What to binge: what would fill each wall that day, the same for everyone
 * (`rows.ts` gives each series its one place); null when nothing fits.
 * Asked and cached with the moments' version, as the feature.
 */
const getBingeWalls = (day: string) =>
  bingeWallsOfDay(day, HOME_MOMENTS_VERSION);

async function bingeWallsOfDay(
  day: string,
  version: number,
): Promise<BingeWalls | null | Unavailable> {
  'use cache';
  cacheTag(tags.home);
  const date = apiDate(day);
  const result = await tryApi(() =>
    apiFetch<BingeWalls>('/home/binge-wall', {
      notFound: 'null',
      query: { date, v: version },
    }),
  );
  cacheLifeForDayBuild('medium', result, date);
  return result;
}

export type FeatureSlotKind = Feature['kind'];

/**
 * What the day's feature slot really draws, for its placeholder: the
 * signed-out page's row (the same cached plan the section renders, so no
 * extra request), which differs from the date's plan when the planned kind
 * had nothing (a fall-through), on a Countdown day, or when a row above
 * already draws its show; a null kind when the slot draws nothing. When the
 * API is unavailable, the plan (`featureKindOfDay`), the best guess for
 * when it answers.
 */
export async function getFeatureSlot(day: string): Promise<
  Readonly<{
    /** How many the feature draws where its layout follows the count (stills, Countdown chips, the binge show's seasons) */
    count: number | null;
    kind: FeatureSlotKind | null;
  }>
> {
  const { feature } = await getSharedRows(day);
  if (isUnavailable(feature)) {
    return { count: null, kind: featureKindOfDay(day) };
  }
  return {
    count: feature ? slotCount(feature) : null,
    kind: feature?.kind ?? null,
  };
}

/** The count a feature's placeholder follows (`getFeatureSlot`) */
function slotCount(feature: Feature): number | null {
  switch (feature.kind) {
    case 'stills':
      return feature.stills.length;
    case 'countdown':
      return feature.premieres.filter(
        (premiere) => !!premiere.series.backdropImage,
      ).length;
    case 'binge':
      // the first show's seasons: its ladder's rows
      return bingeChoices(feature)[0]?.seasons.length ?? null;
    default:
      return null;
  }
}

/** The toy slot's kind on a day, for its placeholder: as `getFeatureSlot` */
export async function getToySlot(day: string): Promise<ToyKind | null> {
  const { toy } = await getSharedRows(day);
  if (isUnavailable(toy)) {
    return toyKindOfDay(day);
  }
  return toy?.kind === 'toy' ? toy.toy.kind : null;
}

/**
 * "New this week": what premiered (a new series or a new season) in the
 * week up to `day`, as the API ranks it (the rank stays the API's: the
 * place among the week's premieres, also when a show above it is left out)
 */
async function newThisWeekOf(day: string): Promise<NewThisWeek | Unavailable> {
  'use cache';
  cacheTag(tags.home);
  const date = apiDate(day);
  const answer = await tryApi(() =>
    apiFetch<NewThisWeek>('/home/new-this-week', { query: { date } }),
  );
  cacheLifeForDayBuild('short', answer, date);
  return answer;
}

/**
 * Premieres (new shows and new seasons) as seen on `day`. Asked with the
 * day (`?date=`): the API builds today's list either way, but the day in
 * the URL gives each day its own CDN copy, so the first render of a new
 * day never gets yesterday's list served stale.
 */
async function premieresOf(day: string): Promise<Premieres | Unavailable> {
  'use cache';
  cacheTag(tags.home);
  const premieres = await tryApi(() =>
    apiFetch<Premieres>('/premieres', { query: { date: apiDate(day) } }),
  );
  cacheLifeForDayBuild('short', premieres, day);
  return premieres;
}

const mapRead = <T, U>(
  read: Promise<T | Unavailable>,
  map: (value: T) => U,
): Promise<U | Unavailable> =>
  read.then((value) => (isUnavailable(value) ? value : map(value)));

/** The day's reads as they answered, for a stand-in check */
const readsOf = (day: string) => ({
  bingeWall: getBingeWalls(day),
  feature: getFeature(day),
  newThisWeek: newThisWeekOf(day),
  premieres: premieresOf(day),
  toy: getToy(day),
});

/**
 * The shared reads Home is built from (`rows.ts`), each its own cached
 * loader on its own life: the same for every visitor, signed in or not.
 */
export function homeSources(
  day: string,
  reads: ReturnType<typeof readsOf> = readsOf(day),
): SharedSources {
  return {
    bingeWall: mapRead(reads.bingeWall, (result) => result?.walls ?? []),
    feature: mapRead(reads.feature, (result) => result?.feature ?? null),
    hiddenGems: hiddenGemsPool(isoWeekOf(day)),
    newThisWeek: mapRead(reads.newThisWeek, (answer) => answer.items),
    pick: pickPool(day),
    // drawn on their backdrop: one without it is left out (the API already
    // does; a cached older answer may not)
    premieres: mapRead(reads.premieres, (answer) =>
      onDay(answer.items, day).filter((item) => !!item.series.backdropImage),
    ),
    spotlight: getSpotlight(),
    topPicks: topPicksPool(day.slice(0, 7)),
    toy: mapRead(reads.toy, (result) => result?.toy ?? null),
  };
}

/**
 * Whether the day's reads answered with another day's build (the API's
 * stand-in while the day's is built): what is built from them is kept
 * only for the outage life, so the day's lists show as soon as they're in.
 * The reads are the cached loaders, so asking again costs no request.
 */
export async function isStandInDay(
  day: string,
  reads: ReturnType<typeof readsOf> = readsOf(day),
): Promise<boolean> {
  const date = apiDate(day);
  const [bingeWall, feature, toy, newThisWeek, premieres] = await Promise.all([
    reads.bingeWall,
    reads.feature,
    reads.toy,
    reads.newThisWeek,
    reads.premieres,
  ]);
  return (
    [bingeWall, feature, toy, newThisWeek].some(
      (read) => !!read && !isUnavailable(read) && isStandIn(read, date),
    ) ||
    (!isUnavailable(premieres) && isStandIn(premieres, day))
  );
}

/** Home's rows as every signed-out visitor gets them */
export type SharedRows = Readonly<{
  [Row in keyof SharedSources]: Awaited<HomeRows[Row]>;
}>;

/**
 * The signed-out page's rows, planned once (`planHome`, no show twice) and
 * cached for the day on the shortest life of what it is built from: a
 * failed read or another day's stand-in keeps it only for the outage life,
 * so it is planned again soon. The reads are their own cached loaders, so
 * planning again costs no request for the ones that answered.
 */
export async function getSharedRows(day: string): Promise<SharedRows> {
  'use cache';
  cacheTag(tags.home);
  const reads = readsOf(day);
  const rows = planHome(homeSources(day, reads));
  const [feature, toy, standIn] = await Promise.all([
    reads.feature,
    reads.toy,
    isStandInDay(day, reads),
  ]);
  const [
    spotlight,
    topPicks,
    pick,
    bingeWall,
    hiddenGems,
    featureRow,
    newThisWeekRow,
    premieresRow,
    toyRow,
  ] = await Promise.all([
    rows.spotlight,
    rows.topPicks,
    rows.pick,
    rows.bingeWall,
    rows.hiddenGems,
    rows.feature,
    rows.newThisWeek,
    rows.premieres,
    rows.toy,
  ]);
  const shared = {
    bingeWall,
    feature: featureRow,
    hiddenGems,
    newThisWeek: newThisWeekRow,
    pick,
    premieres: premieresRow,
    spotlight,
    topPicks,
    toy: toyRow,
  };
  // `short`: the spotlight every row gives way to turns over that often
  cacheLifeFor(
    standIn ? 'unavailable' : 'short',
    ...Object.values(shared),
    feature,
    toy,
  );
  return shared;
}
