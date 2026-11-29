/**
 * The stats segments derived from one year's watched items. On a miss each
 * segment computes and caches only its own result: the segments are requested
 * concurrently (separate Lambdas), so filling the others here would multiply
 * the work and the writes.
 */

import type {
  StatsMetrics,
  StatsWatchedSeriesItem,
  StatsWeeklyItem,
} from '@tvseri.es/schemas';
import { buildPosterImageUrl } from '@tvseri.es/utils';

import { getAllListItems } from '@/lib/db/list';

import {
  aggregateCountries,
  aggregateGenres,
  aggregateProviders,
} from './aggregations';
import { getAllTimeStats } from './allTime';
import { getStatsCaches, setStatsCache } from './cache';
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

/**
 * Computes one segment from the year's watched items and caches it
 * (best-effort). `timeZone`: the user's (`timeZoneForCountry`), which the
 * route already knows from the user it read.
 */
export const computeYearSegment = async (
  { timeZone, userId }: Readonly<{ timeZone: string; userId: string }>,
  year: number,
  segment: YearSegment,
) => {
  const result = await SEGMENTS[segment]({
    load: () => getWatchedItemsForYear(userId, year, timeZone),
    timeZone,
    userId,
    year,
  });

  await setStatsCache(userId, year, segment, result);
  return result;
};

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

const computeMetrics = async (
  userId: string,
  year: number,
  timeZone: string,
) => {
  const items = await getWatchedItemsForYear(userId, year, timeZone);
  const metrics = calculateMetrics(items, year, timeZone);

  await setStatsCache<CachedMetrics>(userId, year, 'metrics', {
    ...metrics,
    timeZone,
  });
  return metrics;
};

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

  const [current, previous] = await Promise.all([
    isUsableMetrics(cachedCurrent, timeZone)
      ? toMetrics(cachedCurrent)
      : computeMetrics(userId, year, timeZone),
    isUsableMetrics(cachedPrevious, timeZone)
      ? toMetrics(cachedPrevious)
      : computeMetrics(userId, year - 1, timeZone),
  ]);

  return { current, previous };
};
