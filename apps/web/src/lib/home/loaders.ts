import 'server-only';

import { HOME_BUILDS_VERSION } from '@tvseri.es/constants';
import type {
  BingeWalls,
  NewThisWeek,
  Premiere,
  Premieres,
  StillsOfTheDay,
  TvSeries,
  WhatsOn,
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
  type StillsSlotRow,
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
 * One season in stills: the day's season, then a spare. `null`: none passes
 * today (the API's cached 404). Asked and cached with the day builds' version
 * (`HOME_BUILDS_VERSION`), so a change in what a day draws misses every older
 * copy: the CDN's (`?v=`) and this loader's.
 */
export const getStills = (day: string) => stillsOfDay(day, HOME_BUILDS_VERSION);

async function stillsOfDay(
  day: string,
  version: number,
): Promise<StillsOfTheDay | null | Unavailable> {
  'use cache';
  cacheTag(tags.home);
  const result = await tryApi(() =>
    apiFetch<StillsOfTheDay>('/home/stills', {
      notFound: 'null',
      query: { date: day, v: version },
    }),
  );
  cacheLifeForDayBuild('medium', result, day);
  return result;
}

/** What's on; asked and cached with the day builds' version, as the stills */
export const getWhatsOn = (day: string) =>
  whatsOnOfDay(day, HOME_BUILDS_VERSION);

async function whatsOnOfDay(
  day: string,
  version: number,
): Promise<WhatsOn | null | Unavailable> {
  'use cache';
  cacheTag(tags.home);
  const result = await tryApi(() =>
    apiFetch<WhatsOn>('/home/whats-on', {
      notFound: 'null',
      query: { date: day, v: version },
    }),
  );
  cacheLifeForDayBuild('medium', result, day);
  return result;
}

/**
 * What to binge: what would fill each wall that day, the same for everyone
 * (`rows.ts` gives each series its one place); null when nothing fits.
 * Asked and cached with the day builds' version, as the stills.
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
 * What the stills' slot really draws, for its placeholder: the signed-out
 * page's row (the same cached plan the section renders, so no extra request),
 * the Countdown on its days; a null kind when it draws nothing (no season
 * passes, or a row above already draws its series). `count`: how many stills
 * or premieres, which its layout follows; null when the API is unavailable.
 */
export async function getStillsSlot(day: string): Promise<
  Readonly<{
    count: number | null;
    kind: StillsSlotRow['kind'] | null;
  }>
> {
  const { stills } = await getSharedRows(day);
  if (isUnavailable(stills)) {
    return { count: null, kind: 'stills' };
  }
  if (!stills) {
    return { count: null, kind: null };
  }
  const drawn =
    stills.kind === 'countdown' ? stills.premieres : stills.pick.stills;
  return { count: drawn.length, kind: stills.kind };
}

/**
 * "New this week": what premiered (a new series or a new season) in the
 * week up to `day`, as the API ranks it (the rank stays the API's: the
 * place among the week's premieres, also when a show above it is left out)
 */
async function newThisWeekOf(day: string): Promise<NewThisWeek | Unavailable> {
  'use cache';
  cacheTag(tags.home);
  const answer = await tryApi(() =>
    apiFetch<NewThisWeek>('/home/new-this-week', { query: { date: day } }),
  );
  cacheLifeForDayBuild('short', answer, day);
  return answer;
}

/**
 * Premieres (new shows and new seasons) and the Countdown. Asked with the
 * day (`?date=`): the API builds today's list either way, but the day in
 * the URL gives each day its own CDN copy, so the first render of a new
 * day never gets yesterday's list served stale. With the day builds' version
 * too, as the stills.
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
 * Premieres as seen on `day`, each with a backdrop: they are drawn on it (the
 * API leaves out one without; a cached older answer may not)
 */
const drawnOn = (premieres: ReadonlyArray<Premiere>, day: string) =>
  onDay(premieres, day).filter(({ series }) => !!series.backdropImage);

/** The day's reads as they answered, for a stand-in check */
const readsOf = (day: string) => ({
  bingeWall: getBingeWalls(day),
  newThisWeek: newThisWeekOf(day),
  premieres: getPremieres(day),
  stills: getStills(day),
  whatsOn: getWhatsOn(day),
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
    countdown: mapRead(reads.premieres, ({ countdown }) =>
      countdown.isDue ? drawnOn(countdown.items, day) : [],
    ),
    newThisWeek: mapRead(reads.newThisWeek, (answer) => answer.items),
    pick: pickPool(day),
    premieres: mapRead(reads.premieres, ({ items }) => drawnOn(items, day)),
    spotlight: getSpotlight(),
    stills: mapRead(reads.stills, (result) => result?.picks ?? []),
    topPicks: topPicksPool(day.slice(0, 7)),
    whatsOn: mapRead(reads.whatsOn, (result) => result?.channels ?? []),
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
  const [bingeWall, stills, whatsOn, newThisWeek, premieres] =
    await Promise.all([
      reads.bingeWall,
      reads.stills,
      reads.whatsOn,
      reads.newThisWeek,
      reads.premieres,
    ]);
  return (
    [bingeWall, stills, whatsOn, newThisWeek].some(
      (read) => !!read && !isUnavailable(read) && isStandIn(read, day),
    ) ||
    (!isUnavailable(premieres) && isStandIn(premieres, day))
  );
}

/** Home's rows as every signed-out visitor gets them */
export type SharedRows = Readonly<{
  [Row in Exclude<keyof SharedSources, 'countdown'>]: Awaited<HomeRows[Row]>;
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
  const [stills, whatsOn, standIn] = await Promise.all([
    reads.stills,
    reads.whatsOn,
    isStandInDay(day, reads),
  ]);
  const [
    spotlight,
    topPicks,
    pick,
    bingeWall,
    stillsRow,
    newThisWeekRow,
    premieresRow,
    whatsOnRow,
  ] = await Promise.all([
    rows.spotlight,
    rows.topPicks,
    rows.pick,
    rows.bingeWall,
    rows.stills,
    rows.newThisWeek,
    rows.premieres,
    rows.whatsOn,
  ]);
  const shared = {
    bingeWall,
    newThisWeek: newThisWeekRow,
    pick,
    premieres: premieresRow,
    spotlight,
    stills: stillsRow,
    topPicks,
    whatsOn: whatsOnRow,
  };
  // `short`: the spotlight every row gives way to turns over that often
  cacheLifeFor(
    standIn ? 'unavailable' : 'short',
    ...Object.values(shared),
    stills,
    whatsOn,
  );
  return shared;
}
