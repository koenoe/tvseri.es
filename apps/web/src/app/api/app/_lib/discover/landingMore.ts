import 'server-only';

import type { AppLandingMore } from '@tvseri.es/schemas';

import { isUnavailable } from '@/lib/cache/unavailable';
import { readDurationPage } from '@/lib/discover/duration/durationPage';

import { AppNotFound, appError } from '../appRoute';
import { gridShows } from './landingParts';
import { settled } from './parts';

/**
 * A grid's next page (`loadMoreDuration`): only a length's landing reads
 * on. 404 for another kind, a length that isn't one or a cursor the grid
 * never sends; 503 while the page can't be read, so the app offers to try
 * again (the web's `PaginationNotice`) instead of keeping a gap.
 */
export async function landingMoreAnswer(
  kind: string,
  slug: string,
  cursor: string,
): Promise<AppLandingMore | Response> {
  if (kind !== 'duration') {
    throw new AppNotFound();
  }
  const page = await settled(readDurationPage(slug, cursor));
  if (page === null) {
    throw new AppNotFound();
  }
  if (isUnavailable(page)) {
    return appError('Unavailable', 503);
  }
  return { nextCursor: page.nextCursor, shows: gridShows(page.items) };
}
