/**
 * The raw watched items are never stored in the Cache table: thousands of
 * episodes would pass DynamoDB's 400 KB item limit. Concurrent reads are
 * deduplicated in memory; only the computed stats (small) are cached.
 */

import type { WatchedItem } from '@tvseri.es/schemas';
import { getAllWatched } from '@/lib/db/watched';
import { dedupe } from '@/utils/dedupe';

import { localYear } from './days';
import { countsInStats } from './regular';

/** The only attributes the year stats read (ProjectionExpression) */
const STATS_ATTRIBUTES = [
  'episodeNumber',
  'importId',
  'posterPath',
  'runtime',
  'seasonNumber',
  'seriesId',
  'slug',
  'source',
  'title',
  'watchedAt',
  'watchProviderId',
  'watchProviderLogoPath',
  'watchProviderName',
] as const satisfies ReadonlyArray<keyof WatchedItem>;

export type StatsWatchedItem = Readonly<
  Pick<WatchedItem, (typeof STATS_ATTRIBUTES)[number]>
>;

/**
 * A year's watched regular episodes in the user's zone (only the attributes
 * stats read; specials never count, see countsInStats): the watches whose
 * local day is in the year (`localYear`). New Year's Eve in New York belongs
 * to the old year, New Year's morning in Tokyo to the new one. Deduplicates
 * concurrent requests for the same user, year and zone.
 */
export const getWatchedItemsForYear = (
  userId: string,
  year: number,
  timeZone: string,
): Promise<StatsWatchedItem[]> =>
  dedupe(`watched:${userId}:${year}:${timeZone}`, async () =>
    (
      await getAllWatched({
        attributes: STATS_ATTRIBUTES,
        ...localYear(year, timeZone),
        userId,
      })
    ).filter(countsInStats),
  );

/**
 * Every watched regular episode of a user, all years (base table, the few
 * attributes the all-time segment reads: projecting more costs nothing, reads
 * are billed by item size; specials never count, see countsInStats).
 */
export const getAllTimeWatchedItems = (userId: string) =>
  dedupe(`watched:${userId}:all`, async () =>
    (
      await getAllWatched({
        attributes: [
          'dateUnknown',
          'runtime',
          'seasonNumber',
          'seriesId',
          'watchedAt',
        ],
        userId,
      })
    ).filter(countsInStats),
  );
