import 'server-only';

import type { Person } from '@tvseri.es/schemas';

import { isTmdbId } from '@/app/api/handlers';
import { ApiError } from '@/lib/api/client';
import { isUnavailable } from '@/lib/cache/unavailable';
import { loadPerson } from '@/lib/person/loaders';

import { AppNotFound } from '../appRoute';

/**
 * The person at `/person/:id` as the page reads them (`loadPerson`, the one
 * cached `/person/:id` read): an id that can't be a TMDB id, a person the
 * API doesn't know or an adult one is `AppNotFound`, as the web page's 404;
 * an outage is a failed read (502), never an answer.
 */
export async function personFor(id: string): Promise<Person> {
  if (!isTmdbId(id)) {
    throw new AppNotFound();
  }
  const result = await loadPerson(Number(id));
  if (isUnavailable(result)) {
    throw new ApiError(503, 'Unavailable');
  }
  if (result.status === 'not-found') {
    throw new AppNotFound();
  }
  return result.person;
}
