'use server';

import { isUnavailable } from '@/lib/cache/unavailable';
import { readDurationPage } from '@/lib/discover/duration/durationPage';

/**
 * One more page of a length's shows for the grid's infinite scroll, as the
 * grid's `Page`: null when it did not load or the input is not a length and
 * a page.
 */
export async function loadMoreDuration(bucket: string, cursor: string) {
  const page = await readDurationPage(bucket, cursor);
  return page === null || isUnavailable(page) ? null : page;
}
