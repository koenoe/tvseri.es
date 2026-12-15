import type { Season, TvSeries } from '@tvseri.es/schemas';
import { MARK_COPY } from '@/lib/catalogue';
import { readThroughStale } from '@/lib/db/cache/readThroughStale';
import { fetchTvSeriesSeason, fetchTvSeriesSeasons } from '@/lib/tmdb/seasons';

/** Each season a mark reads, stored as the show is (`MARK_COPY`) */
const { freshSeconds: FRESH_SECONDS, keepSeconds: KEEP_SECONDS } = MARK_COPY;
const WAIT_MS = MARK_COPY.waitMs;

const seasonKey = (id: number, seasonNumber: number) =>
  `mark-season:v1:${id}:${seasonNumber}`;

export const seasonForMark = async (
  id: number,
  seasonNumber: number,
): Promise<Season | undefined> =>
  (await readThroughStale(
    seasonKey(id, seasonNumber),
    FRESH_SECONDS,
    KEEP_SECONDS,
    async () => (await fetchTvSeriesSeason(id, seasonNumber)) ?? null,
    { waitMs: WAIT_MS },
  )) ?? undefined;

/**
 * Several seasons at once, each stored as `seasonForMark` stores it: those
 * not stored fresh come from one batched TMDB call
 * (`fetchTvSeriesSeasons`). A season TMDB doesn't list is absent.
 */
export const seasonsForMark = async (
  id: number,
  seasonNumbers: ReadonlyArray<number>,
): Promise<ReadonlyMap<number, Season>> => {
  const numbers = [...new Set(seasonNumbers)];
  // Started by the first season that needs TMDB, shared by the rest
  let batch: ReturnType<typeof fetchTvSeriesSeasons> | undefined;
  const loaded = await Promise.all(
    numbers.map((number) =>
      readThroughStale(
        seasonKey(id, number),
        FRESH_SECONDS,
        KEEP_SECONDS,
        async () => {
          batch ??= fetchTvSeriesSeasons(id, numbers);
          return (await batch)?.get(number) ?? null;
        },
        { waitMs: WAIT_MS },
      ),
    ),
  );
  return new Map(
    loaded.flatMap((season, index) =>
      season ? [[numbers[index] as number, season] as const] : [],
    ),
  );
};

/**
 * The season numbers a show has, specials (0) included. Only these are read:
 * a number it doesn't have (S000…S999 in a crafted request) would cost TMDB
 * a read and store a null.
 */
export const seasonNumbersOf = (
  show: Pick<TvSeries, 'seasons' | 'specials'> | undefined,
): ReadonlySet<number> =>
  new Set([
    ...(show?.seasons ?? []).map((season) => season.seasonNumber),
    ...(show?.specials ? [0] : []),
  ]);
