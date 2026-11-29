import type { StatsMetrics, WatchedItem } from '@tvseri.es/schemas';
import { dayKeyIn } from '@tvseri.es/utils';

import { daysInYearSoFar, longestRun } from './days';

type MetricsItem = Readonly<
  Pick<WatchedItem, 'runtime' | 'seriesId' | 'watchedAt'>
>;

/**
 * The year's tiles from its watches (the local year, `getWatchedItemsForYear`):
 * the streak and the average per day count the user's local days, as the
 * heatmap does (`calculateDaily`).
 */
export const calculateMetrics = (
  items: ReadonlyArray<MetricsItem>,
  year: number,
  timeZone: string,
  now = Date.now(),
): StatsMetrics => {
  const totalRuntime = items.reduce(
    (sum, item) => sum + (item.runtime || 0),
    0,
  );
  const episodeCount = items.length;
  const seriesCount = new Set(items.map((i) => i.seriesId)).size;
  const longestStreak =
    longestRun(items.map((item) => dayKeyIn(item.watchedAt, timeZone)))?.days ??
    0;
  const daysInPeriod = daysInYearSoFar(year, timeZone, now);
  const avgPerDay =
    episodeCount > 0 ? Math.round((episodeCount / daysInPeriod) * 10) / 10 : 0;

  return { avgPerDay, episodeCount, longestStreak, seriesCount, totalRuntime };
};

export const getUniqueSeriesIds = (
  items: ReadonlyArray<Readonly<Pick<WatchedItem, 'seriesId'>>>,
): number[] => [...new Set(items.map((item) => item.seriesId))];
