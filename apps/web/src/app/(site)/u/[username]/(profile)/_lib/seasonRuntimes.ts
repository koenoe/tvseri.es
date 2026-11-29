import type { UpNextItem } from '@tvseri.es/schemas';

/**
 * A season's minutes per episode (index = episode − 1) from the show's Up
 * next item on that season, so a lane row (Almost done, Out now) can sum
 * its time left again after a mark; absent when Up next has none there.
 */
export function seasonRuntimesOf(
  row: Readonly<{ seriesId: number; season: number }>,
  upNext: ReadonlyArray<UpNextItem>,
): ReadonlyArray<number> | undefined {
  return upNext.find(
    (item) => item.seriesId === row.seriesId && item.season === row.season,
  )?.seasonRuntimes;
}
