/**
 * One lookup serves the genre and country stats, which read the same series.
 * Kept per series (not per user) in the Cache table for a week, so all users'
 * and years' stats share them; only misses go to TMDB.
 */

import { getShow } from '@/lib/catalogue';
import { readThroughMany } from '@/lib/db/cache/readThrough';
import { TMDB_CONCURRENCY } from '@/lib/upstream/budget';

import type { StatsSeriesMeta } from './aggregations';

const CACHE_TTL = 7 * 24 * 60 * 60;

const cacheKey = (id: number) => `stats-series:v1:${id}`;

/**
 * In the ids' order. Series TMDB doesn't know resolve to `undefined` and are
 * skipped by the aggregations; any other TMDB failure rejects, so a partial
 * result never gets cached.
 */
export const fetchStatsSeriesMeta = async (
  ids: ReadonlyArray<number>,
): Promise<Array<StatsSeriesMeta | undefined>> => {
  const meta = await readThroughMany<number, StatsSeriesMeta | undefined>(ids, {
    concurrency: TMDB_CONCURRENCY,
    failures: 'reject',
    key: cacheKey,
    load: async (id) => {
      const series = await getShow(id);
      return (
        series && {
          countries: (series.countries ?? []).map(({ code, name }) => ({
            code,
            name,
          })),
          genres: series.genres.map(({ name }) => ({ name })),
        }
      );
    },
    // A show TMDB doesn't know is asked again next time
    ttl: (value) => (value ? CACHE_TTL : false),
  });
  return ids.map((id) => meta.get(id) ?? undefined);
};
