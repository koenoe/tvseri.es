import 'server-only';

import { DURATION_BUCKETS, type DurationBucket } from '@tvseri.es/schemas';
import * as v from 'valibot';

import { isUnavailable, type Unavailable } from '@/lib/cache/unavailable';
import { getDurationPage } from '@/lib/discover/data/duration';
import type { GridShow } from '@/lib/discover/landing/types';

import { durationCursor, durationPageOf } from './durationCursor';
import { toGridShow } from './gridShow';

const BucketSchema = v.picklist(DURATION_BUCKETS);

export type DurationGridPage = Readonly<{
  items: ReadonlyArray<GridShow>;
  /** the page after it; null on the last */
  nextCursor: string | null;
}>;

/**
 * A page of a length's series as its grid draws them (the web's, the
 * app's), with the cursor to the next; `Unavailable` when it couldn't be
 * read
 */
export async function durationGridPage(
  bucket: DurationBucket,
  page = 1,
): Promise<DurationGridPage | Unavailable> {
  const loaded = await getDurationPage(bucket, page);
  return isUnavailable(loaded)
    ? loaded
    : {
        items: loaded.items.map(toGridShow),
        nextCursor: durationCursor(loaded.nextPage),
      };
}

/**
 * One more page for a grid that reads on as it scrolls (the web's infinite
 * scroll, the app's): the same cached read the first page uses. Null when
 * `bucket` isn't a length or `cursor` a page the grid may ask for.
 */
export async function readDurationPage(
  bucket: string,
  cursor: string,
): Promise<DurationGridPage | Unavailable | null> {
  const length = v.safeParse(BucketSchema, bucket);
  const page = durationPageOf(cursor);
  return length.success && page !== null
    ? durationGridPage(length.output, page)
    : null;
}
