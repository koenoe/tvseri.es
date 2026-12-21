import type { TvSeries } from '@tvseri.es/schemas';
import { addDaysUtc, todayUtc } from '@tvseri.es/utils';
import { getShows } from '@/lib/catalogue/show';
import { readThrough } from '@/lib/db/cache/readThrough';
import { fetchTrending } from '@/lib/mdblist';
import { logWarn } from '@/utils/logWarn';

/**
 * Home's spotlight draws 10 and drops series without a backdrop; the
 * profile's start deck draws 12; the 404 and Up next (3) take from the same
 * 12
 */
export const TRENDING_SIZE = 12;

/** How long after a season starts its series goes ahead of the others */
const NEW_SEASON_DAYS = 30;

const TRENDING_TTL = 3600;

/** The day the latest season that has started began; '' when none has */
const latestSeasonStart = (
  series: Pick<TvSeries, 'seasons'>,
  today: string,
): string =>
  (series.seasons ?? [])
    .map((season) => season.airDate.slice(0, 10))
    .filter((date) => date <= today)
    .sort()
    .at(-1) ?? '';

/**
 * New seasons first, each part in the list's own order. The list is a
 * popularity chart of the last 90 days' seasons, so by rank alone a big weekly
 * series opens Home for its whole run.
 */
export const newSeasonsFirst = (
  ids: ReadonlyArray<number>,
  shows: ReadonlyArray<Pick<TvSeries, 'id' | 'seasons'>>,
  today: string,
): ReadonlyArray<number> => {
  const since = addDaysUtc(today, -NEW_SEASON_DAYS);
  const fresh = new Set(
    shows
      .filter((show) => latestSeasonStart(show, today) >= since)
      .map((show) => show.id),
  );
  return [
    ...ids.filter((id) => fresh.has(id)),
    ...ids.filter((id) => !fresh.has(id)),
  ];
};

/**
 * This week's trending series, as every place reads them (the spotlight, its
 * lines, the toys, a network's page), so all of them mean the same twelve.
 * Without the season dates the list keeps its own order, stored for nobody.
 */
export const trendingIds = async (): Promise<ReadonlyArray<number>> => {
  try {
    return await readThrough('trending-ids:v1', TRENDING_TTL, async () => {
      const ids = await fetchTrending();
      const shows = await getShows(ids);
      return newSeasonsFirst(ids, shows, todayUtc()).slice(0, TRENDING_SIZE);
    });
  } catch (error) {
    logWarn('Trending: no season dates, keeping the list order', error);
    return (await fetchTrending()).slice(0, TRENDING_SIZE);
  }
};
