import 'server-only';

import { HOME_BUILDS_VERSION } from '@tvseri.es/constants';
import type {
  BingeWalls,
  NewThisWeek,
  Premieres,
  TvSeries,
} from '@tvseri.es/schemas';
import { rotationIndex, todayUtc } from '@tvseri.es/utils';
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
 * A day build's life: its profile, or only the outage life when the read
 * failed or answered with another day's build (the API's stand-in)
 */
const cacheLifeForDayBuild = (
  profile: 'medium' | 'short',
  answer: Readonly<{ date: string }> | null | Unavailable,
  day: string,
) => {
  const standIn = !isUnavailable(answer) && !!answer && isStandIn(answer, day);
  cacheLifeFor(standIn ? 'unavailable' : profile, answer);
};

/**
 * What to binge: what would fill each wall that day, the same for everyone
 * (`rows.ts` gives each series its one place); null when nothing fits.
 * Asked and cached with the day builds' version (`HOME_BUILDS_VERSION`), so a
 * change in what a day draws misses every older copy: the CDN's (`?v=`) and
 * this loader's.
 */
const getBingeWalls = (day: string) =>
  bingeWallsOfDay(day, HOME_BUILDS_VERSION);

async function bingeWallsOfDay(
  day: string,
  version: number,
): Promise<BingeWalls | null | Unavailable> {
  'use cache';
  cacheTag(tags.home);
  const result = await tryApi(() =>
    apiFetch<BingeWalls>('/home/binge-wall', {
      notFound: 'null',
      query: { date: day, v: version },
    }),
  );
  cacheLifeForDayBuild('medium', result, day);
  return result;
}

/**
 * "New this week": what premiered (a new series or a new season) in the
 * week up to `day`, in the API's order. With the day builds' version, as What
 * to binge.
 */
const getNewThisWeek = (day: string) => newThisWeekOf(day, HOME_BUILDS_VERSION);

async function newThisWeekOf(
  day: string,
  version: number,
): Promise<NewThisWeek | Unavailable> {
  'use cache';
  cacheTag(tags.home);
  const answer = await tryApi(() =>
    apiFetch<NewThisWeek>('/home/new-this-week', {
      query: { date: day, v: version },
    }),
  );
  cacheLifeForDayBuild('short', answer, day);
  return answer;
}

/**
 * Premieres (new shows and new seasons). Asked with the
 * day (`?date=`): the API builds today's list either way, but the day in
 * the URL gives each day its own CDN copy, so the first render of a new
 * day never gets yesterday's list served stale. With the day builds' version
 * too, as What to binge.
 */
const getPremieres = (day: string) => premieresOf(day, HOME_BUILDS_VERSION);

async function premieresOf(
  day: string,
  version: number,
): Promise<Premieres | Unavailable> {
  'use cache';
  cacheTag(tags.home);
  const premieres = await tryApi(() =>
    apiFetch<Premieres>('/premieres', {
      query: { date: day, v: version },
    }),
  );
  cacheLifeForDayBuild('short', premieres, day);
  return premieres;
}

const mapRead = <T, U>(
  read: Promise<T | Unavailable>,
  map: (value: T) => U,
): Promise<U | Unavailable> =>
  read.then((value) => (isUnavailable(value) ? value : map(value)));

/**
 * Those with a backdrop, for a row drawn on it: the API leaves out one
 * without, a cached older answer may not
 */
const withBackdrop = <
  T extends Readonly<{ series: Pick<TvSeries, 'backdropImage'> }>,
>(
  items: ReadonlyArray<T>,
) => items.filter(({ series }) => !!series.backdropImage);

/** The day's reads as they answered, for a stand-in check */
const readsOf = (day: string) => ({
  bingeWall: getBingeWalls(day),
  newThisWeek: getNewThisWeek(day),
  premieres: getPremieres(day),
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
    newThisWeek: mapRead(reads.newThisWeek, ({ items }) => withBackdrop(items)),
    pick: pickPool(day),
    premieres: mapRead(reads.premieres, ({ items }) =>
      withBackdrop(onDay(items, day)),
    ),
    spotlight: getSpotlight(),
    topPicks: topPicksPool(day.slice(0, 7)),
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
  const [bingeWall, newThisWeek, premieres] = await Promise.all([
    reads.bingeWall,
    reads.newThisWeek,
    reads.premieres,
  ]);
  return (
    [bingeWall, newThisWeek].some(
      (read) => !!read && !isUnavailable(read) && isStandIn(read, day),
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
  const [
    standIn,
    spotlight,
    topPicks,
    pick,
    bingeWall,
    newThisWeek,
    premieres,
  ] = await Promise.all([
    isStandInDay(day, reads),
    rows.spotlight,
    rows.topPicks,
    rows.pick,
    rows.bingeWall,
    rows.newThisWeek,
    rows.premieres,
  ]);
  const shared = {
    bingeWall,
    newThisWeek,
    pick,
    premieres,
    spotlight,
    topPicks,
  };
  // `short`: the spotlight every row gives way to turns over that often
  cacheLifeFor(standIn ? 'unavailable' : 'short', ...Object.values(shared));
  return shared;
}
