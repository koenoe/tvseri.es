import 'server-only';

import type { Person } from '@tvseri.es/schemas';

import { apiFetch } from '@/lib/api/client';

import { canonicalPath, toCanonicalId } from './canonical';
import personPath from './personPath';

/** `/person/17419`: a person by id alone */
const ID_ALONE = /^\/person\/([^/]+)$/;

/**
 * The proxy waits this long for the person before the first byte; past it
 * the page answers and redirects in its stream, as without the proxy
 */
const LOOKUP_TIMEOUT_MS = 2000;

/**
 * Where a person's id-alone URL 308s to before any page renders: their
 * canonical `/person/{id}/{slug}`. Rendered instead, the page streams its
 * shell first and can only redirect in the stream, and the client
 * navigation that follows left the person's slow sections on their
 * skeletons for good on Vercel (Awards while Wikidata was cold).
 *
 * Null leaves the URL to the page: not an id alone, leading zeros (the
 * config redirect's), an unknown or adult person (the page's 404), a name
 * without a slug (its id alone is canonical), or the API not answering in
 * time.
 */
export async function personIdRedirect(
  pathname: string,
): Promise<string | null> {
  const id = ID_ALONE.exec(pathname)?.[1];
  if (!id || toCanonicalId(id) !== id) {
    return null;
  }
  try {
    const person = await apiFetch<Person>('/person/:id', {
      notFound: 'null',
      params: { id },
      timeoutMs: LOOKUP_TIMEOUT_MS,
    });
    if (!person || person.isAdult) {
      return null;
    }
    return canonicalPath({ id }, person, personPath);
  } catch {
    // apiFetch has logged it; the page handles an outage itself
    return null;
  }
}
