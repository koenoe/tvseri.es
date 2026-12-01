/**
 * The stats segments derived from one year's watched items. A Stats page asks
 * for them all at once, each its own Lambda: on a miss, the first to claim
 * the year (singleFlight.ts) reads it once and computes and stores every
 * filled segment; the others wait for theirs to be stored, and compute it
 * alone only when it isn't by then. Each reading the year itself read it
 * ten times over. `daily` and the summary's metrics are read on their own
 * too (History's This week, the years list), so they never claim or wait: a
 * lone read of them must not compute a whole year.
 */

import type {
  StatsMetrics,
  StatsWatchedSeriesItem,
  StatsWeeklyItem,
} from '@tvseri.es/schemas';
import { buildPosterImageUrl, sleep } from '@tvseri.es/utils';

import { claim, release } from '@/lib/db/cache/singleFlight';
import { getAllListItems } from '@/lib/db/list';
import { logWarn } from '@/utils/logWarn';

import {
  aggregateCountries,
  aggregateGenres,
  aggregateProviders,
} from './aggregations';
import { getAllTimeStats } from './allTime';
import { getStatsCache, getStatsCaches, setStatsCache } from './cache';
import { calculateMetrics, getUniqueSeriesIds } from './calculations';
import { getWatchedItemsForYear, type StatsWatchedItem } from './data';
import { localWeekIndex, localYear } from './days';
import {
  calculateDaily,
  calculateFinished,
  calculateNewOrBack,
  calculateShows,
  calculateWhen,
} from './segments';
import { fetchStatsSeriesMeta } from './seriesMeta';

/** Episodes and runtime per week of local days */
const calculateWeekly = (
  items: ReadonlyArray<StatsWatchedItem>,
  year: number,
  timeZone: string,
): StatsWeeklyItem[] => {
  const weekCounts = Array.from({ length: 53 }, (_, i) => ({
    episodes: 0,
    runtimeHours: 0,
    totalRuntime: 0,
    week: i + 1,
  }));

  items.forEach((item) => {
    const weekIndex = localWeekIndex(item.watchedAt, timeZone, year);

    if (weekIndex >= 0 && weekIndex < 53) {
      weekCounts[weekIndex]!.episodes += 1;
      weekCounts[weekIndex]!.totalRuntime += item.runtime || 0;
    }
  });

  weekCounts.forEach((week) => {
    week.runtimeHours = Math.round((week.totalRuntime / 60) * 10) / 10;
  });

  return weekCounts;
};

const calculateWatchedSeries = (
  items: ReadonlyArray<StatsWatchedItem>,
): StatsWatchedSeriesItem[] => {
  const uniqueItems = [
    ...new Map(items.map((item) => [item.seriesId, item])).values(),
  ];

  return uniqueItems.map((item) => ({
    id: item.seriesId,
    posterImage: item.posterPath ? buildPosterImageUrl(item.posterPath) : null,
    slug: item.slug,
    title: item.title,
  }));
};

/** What a segment is computed from */
type SegmentInput = Readonly<{
  /** The year's watches (local year), read only by the segments that use them */
  load: () => Promise<StatsWatchedItem[]>;
  /** The user's zone (from their country): the year, its days and weeks */
  timeZone: string;
  userId: string;
  year: number;
}>;

const SEGMENTS = {
  countries: async ({ load }: SegmentInput) =>
    aggregateCountries(
      await fetchStatsSeriesMeta(getUniqueSeriesIds(await load())),
    ),
  daily: async ({ load, timeZone }: SegmentInput) =>
    calculateDaily(await load(), timeZone),
  finished: async ({ load, timeZone, userId, year }: SegmentInput) => {
    const [items, finishedItems] = await Promise.all([
      load(),
      getAllListItems({
        ...localYear(year, timeZone),
        listId: 'WATCHED',
        userId,
      }),
    ]);
    return calculateFinished(items, finishedItems);
  },
  genres: async ({ load }: SegmentInput) =>
    aggregateGenres(
      await fetchStatsSeriesMeta(getUniqueSeriesIds(await load())),
    ),
  'new-or-back': async ({ load, timeZone, userId, year }: SegmentInput) => {
    const [items, allTime] = await Promise.all([
      load(),
      getAllTimeStats(userId, timeZone),
    ]);
    return calculateNewOrBack(
      items,
      new Map(allTime.firstWatch),
      year,
      timeZone,
    );
  },
  providers: async ({ load }: SegmentInput) => aggregateProviders(await load()),
  shows: async ({ load, timeZone, year }: SegmentInput) =>
    calculateShows(await load(), year, timeZone),
  'watched-series': async ({ load }: SegmentInput) =>
    calculateWatchedSeries(await load()),
  weekly: async ({ load, timeZone, year }: SegmentInput) =>
    calculateWeekly(await load(), year, timeZone),
  when: async ({ load, timeZone }: SegmentInput) =>
    calculateWhen(await load(), timeZone),
};

export type YearSegment = keyof typeof SEGMENTS;

/** A year's section as cached: a segment, or the year's metrics */
type YearSection = YearSegment | 'metrics';

type User = Readonly<{ timeZone: string; userId: string }>;

/** Long enough to fill a year; then another Lambda may try */
const FILL_CLAIM_SECONDS = 30;
/**
 * A waiting Lambda looks for its section after each of these pauses (3.5 s
 * in all), then computes it alone: well inside the web's 10 s fetch timeout
 */
const WAIT_MS = [100, 150, 250, 350, 500, 650, 750, 750] as const;

const fillKey = ({ timeZone, userId }: User, year: number) =>
  `stats-fill:v1:${userId}:${year}:${timeZone}`;

/**
 * A section as cached for the zone: one that names its zone (`daily`,
 * `when`, `metrics`) counts only when it is the user's
 */
export const isInZone = (value: unknown, timeZone: string) =>
  typeof value !== 'object' ||
  value === null ||
  !('timeZone' in value) ||
  value.timeZone === timeZone;

const computeSection = async (
  { timeZone, userId }: User,
  year: number,
  section: YearSection,
) => {
  if (section === 'metrics') {
    const items = await getWatchedItemsForYear(userId, year, timeZone);
    return {
      ...calculateMetrics(items, year, timeZone),
      timeZone,
    } satisfies CachedMetrics;
  }
  return SEGMENTS[section]({
    load: () => getWatchedItemsForYear(userId, year, timeZone),
    timeZone,
    userId,
    year,
  });
};

/** Computes a section and caches it (best-effort) */
const storeSection = async (user: User, year: number, section: YearSection) => {
  const result = await computeSection(user, year, section);
  await setStatsCache(user.userId, year, section, result);
  return result;
};

/** Read alone elsewhere: computed alone on a miss, never part of a fill */
const ALONE = new Set<YearSection>(['daily', 'metrics']);

/** The sections a fill computes and stores */
const SECTIONS = (Object.keys(SEGMENTS) as YearSegment[]).filter(
  (segment) => !ALONE.has(segment),
);

/**
 * Every section of the year from one read (the Lambda's in-flight read is
 * shared), each stored as soon as it is computed, so a waiting Lambda gets
 * its own early. Answers `section`; the others' failures are only logged.
 */
const fillYear = async (user: User, year: number, section: YearSegment) => {
  const filled = SECTIONS.map((each) => storeSection(user, year, each));
  const settled = await Promise.allSettled(filled);
  settled.forEach((outcome, index) => {
    if (outcome.status === 'rejected' && SECTIONS[index] !== section) {
      logWarn(`Stats ${SECTIONS[index]} failed while filling`, outcome.reason);
    }
  });
  return filled[SECTIONS.indexOf(section)];
};

/** The section another Lambda is storing, or undefined once the wait is over */
const waitForSection = async (
  user: User,
  year: number,
  section: YearSegment,
) => {
  for (const ms of WAIT_MS) {
    await sleep(ms);
    const cached = await getStatsCache(user.userId, year, section);
    if (
      cached !== undefined &&
      cached !== null &&
      isInZone(cached, user.timeZone)
    ) {
      return cached;
    }
  }
  return undefined;
};

/**
 * A section on a cache miss, `timeZone` the user's (`timeZoneForCountry`,
 * which the route knows from the user it read): the year's first miss fills
 * every section, later ones wait for it (see the top of this file).
 */
const yearSection = async (
  user: User,
  year: number,
  section: YearSegment,
): Promise<unknown> => {
  if (ALONE.has(section)) {
    return storeSection(user, year, section);
  }
  const mine = await claim(fillKey(user, year), FILL_CLAIM_SECONDS).catch(
    () => true,
  );
  if (mine) {
    try {
      return await fillYear(user, year, section);
    } finally {
      // Every section is stored (or failed): a later miss fills again at once
      await release(fillKey(user, year)).catch((error: unknown) =>
        logWarn('Stats fill claim release failed', error),
      );
    }
  }
  return (
    (await waitForSection(user, year, section)) ??
    storeSection(user, year, section)
  );
};

/** One segment on a cache miss (see `yearSection`) */
export const computeYearSegment = (
  user: User,
  year: number,
  segment: YearSegment,
) => yearSection(user, year, segment);

/** StatsMetrics as cached: with the zone its days were counted in */
type CachedMetrics = StatsMetrics & Readonly<{ timeZone?: string }>;

/**
 * A cached StatsMetrics is used only when counted in the user's zone (one
 * from before a country change, or from before the tiles counted local
 * days, is computed again), and not with zero runtime but watched episodes
 * (cached before runtimes were backfilled).
 */
const isUsableMetrics = (
  metrics: CachedMetrics | null | undefined,
  timeZone: string,
): metrics is CachedMetrics =>
  !!metrics &&
  metrics.timeZone === timeZone &&
  !(metrics.totalRuntime === 0 && metrics.episodeCount > 0);

const toMetrics = ({
  avgPerDay,
  episodeCount,
  longestStreak,
  seriesCount,
  totalRuntime,
}: CachedMetrics): StatsMetrics => ({
  avgPerDay,
  episodeCount,
  longestStreak,
  seriesCount,
  totalRuntime,
});

/** A year's metrics on a miss, computed alone (see the top of this file) */
const computeMetrics = async (user: User, year: number) =>
  toMetrics((await storeSection(user, year, 'metrics')) as CachedMetrics);

/**
 * StatsMetrics for this year and last year (the summary), each from its own
 * per-year cache key when present; a missing year computes and caches only
 * its metrics. Counted in `timeZone`, the user's (`timeZoneForCountry`).
 */
export const getSummaryMetrics = async (
  userId: string,
  year: number,
  timeZone: string,
) => {
  const [cachedCurrent, cachedPrevious] = await getStatsCaches<CachedMetrics>(
    [
      [year, 'metrics'],
      [year - 1, 'metrics'],
    ],
    userId,
  );

  const user = { timeZone, userId };
  const [current, previous] = await Promise.all([
    isUsableMetrics(cachedCurrent, timeZone)
      ? toMetrics(cachedCurrent)
      : computeMetrics(user, year),
    isUsableMetrics(cachedPrevious, timeZone)
      ? toMetrics(cachedPrevious)
      : computeMetrics(user, year - 1),
  ]);

  return { current, previous };
};
