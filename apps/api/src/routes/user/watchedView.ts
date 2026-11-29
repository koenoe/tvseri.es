import {
  type WatchedItem,
  type WatchSource,
  watchSourceOf,
} from '@tvseri.es/schemas';
import { pick } from '@tvseri.es/utils';

/**
 * Watched items as one viewer may see them. Profiles are public to members,
 * so a member reads someone's rows too: only these fields, never the import
 * id (an import's or a sync's own id, the owner's Undo reads it). A field
 * stored later stays out of members' reads until it is named here.
 */
const MEMBER_FIELDS = [
  'dateUnknown',
  'episodeAirDate',
  'episodeNumber',
  'episodeStillImage',
  'episodeStillPath',
  'episodeTitle',
  'posterImage',
  'posterPath',
  'runtime',
  'seasonNumber',
  'seriesId',
  'slug',
  'title',
  'userId',
  'watchedAt',
  'watchProviderLogoImage',
  'watchProviderLogoPath',
  'watchProviderName',
] as const satisfies ReadonlyArray<keyof WatchedItem>;

/**
 * Each item with `source`, where it came from (`watchSourceOf`: stored, or
 * read from an older record; absent when unknown), for the owner as read
 * and for anyone else only the member fields. The items must hold `source`,
 * `importId` and `watchProviderName` when stored (a full read, or a
 * projection naming them).
 */
export const forViewer = <T extends Partial<WatchedItem>>(
  items: ReadonlyArray<T>,
  isOwner: boolean,
): Array<
  Omit<T, 'importId' | 'source'> &
    Readonly<{ importId?: string; source?: WatchSource }>
> =>
  items.map((item) => ({
    // Every field a member misses is optional on a watched item
    ...(isOwner
      ? item
      : (pick(item, MEMBER_FIELDS) as Omit<T, 'importId' | 'source'>)),
    source: watchSourceOf(item),
  }));
