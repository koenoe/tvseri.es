import 'server-only';

import type { SeriesDetails } from '@tvseri.es/schemas';

import { isTmdbId } from '@/app/api/handlers';
import { ApiError } from '@/lib/api/client';
import { isUnavailable } from '@/lib/cache/unavailable';
import { loadShow } from '@/lib/series/pageLoaders';

import { AppNotFound } from '../appRoute';

/**
 * The series at `/series/:id` as the page reads it (`loadShow`, the one
 * cached `/series/:id` read): an id that can't be a TMDB id, a series the
 * API doesn't know or an adult one is `AppNotFound`; an outage is a failed
 * read (502), never an answer.
 */
export async function seriesFor(id: string): Promise<SeriesDetails> {
  if (!isTmdbId(id)) {
    throw new AppNotFound();
  }
  const show = await loadShow(Number(id));
  if (isUnavailable(show)) {
    throw new ApiError(503, 'Unavailable');
  }
  if (show.status === 'not-found') {
    throw new AppNotFound();
  }
  return show.series;
}
