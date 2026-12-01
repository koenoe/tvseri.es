'use server';

import { DURATION_BUCKETS } from '@tvseri.es/schemas';
import * as v from 'valibot';

import { isUnavailable } from '@/lib/cache/unavailable';

import { getDurationPage } from '../../../_discover/data/duration';
import { toGridShow } from './gridShow';

const InputSchema = v.object({
  bucket: v.picklist(DURATION_BUCKETS),
  // the API's own bounds (`?page=` 1 to 500; the first page comes with the route)
  cursor: v.pipe(v.string(), v.regex(/^[2-9]$|^[1-9]\d{1,2}$/)),
});

/**
 * One more page of a length's shows for the grid's infinite scroll (the same
 * cached read the route's first page uses), as the grid's `Page`: null when
 * it did not load or the input is not a length and a page.
 */
export async function loadMoreDuration(bucket: string, cursor: string) {
  const input = v.safeParse(InputSchema, { bucket, cursor });
  if (!input.success) {
    return null;
  }
  const loaded = await getDurationPage(
    input.output.bucket,
    Number(input.output.cursor),
  );
  return isUnavailable(loaded)
    ? null
    : {
        items: loaded.items.map(toGridShow),
        nextCursor: loaded.nextPage === null ? null : String(loaded.nextPage),
      };
}
