'use server';

import { DURATION_BUCKETS } from '@tvseri.es/schemas';
import * as v from 'valibot';

import { isUnavailable } from '@/lib/cache/unavailable';

import { getDurationPage } from '../../../_discover/data/duration';
import { durationCursor, durationPageOf } from './durationCursor';
import { toGridShow } from './gridShow';

const BucketSchema = v.picklist(DURATION_BUCKETS);

/**
 * One more page of a length's shows for the grid's infinite scroll (the same
 * cached read the route's first page uses), as the grid's `Page`: null when
 * it did not load or the input is not a length and a page.
 */
export async function loadMoreDuration(bucket: string, cursor: string) {
  const length = v.safeParse(BucketSchema, bucket);
  const page = durationPageOf(cursor);
  if (!length.success || page === null) {
    return null;
  }
  const loaded = await getDurationPage(length.output, page);
  return isUnavailable(loaded)
    ? null
    : {
        items: loaded.items.map(toGridShow),
        nextCursor: durationCursor(loaded.nextPage),
      };
}
