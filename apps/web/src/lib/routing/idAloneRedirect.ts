import 'server-only';

import type { Person, TvSeries } from '@tvseri.es/schemas';

import { apiFetch } from '@/lib/api/client';

import { canonicalPath, toCanonicalId } from './canonical';
import personPath from './personPath';
import showPath from './showPath';

/** A show (`/1396`) or a person (`/person/17419`) by id alone */
const KINDS = [
  { endpoint: '/series/:id', pattern: /^\/([^/]+)$/, toPath: showPath },
  {
    endpoint: '/person/:id',
    pattern: /^\/person\/([^/]+)$/,
    toPath: personPath,
  },
] as const;

/**
 * The proxy waits this long for the show or person before the first byte;
 * past it the page answers and redirects in its stream, as without the proxy
 */
const LOOKUP_TIMEOUT_MS = 2000;

/**
 * Where an id-alone URL 308s to before any page renders: the show's or the
 * person's canonical `/{id}/{slug}` URL. Rendered instead, the page streams
 * its shell first and can only redirect in the stream, and the client
 * navigation that follows left slow sections on their skeletons for good on
 * Vercel (a person's Awards while Wikidata was cold). Shows and people take
 * the same path, so the same kind of URL behaves the same everywhere.
 *
 * Null leaves the URL to the page: not an id alone, leading zeros (the
 * config redirect's), an unknown or adult entity (the page's 404), a name
 * without a slug (its id alone is canonical), or the API not answering in
 * time.
 */
export async function idAloneRedirect(
  pathname: string,
): Promise<string | null> {
  for (const kind of KINDS) {
    const id = kind.pattern.exec(pathname)?.[1];
    if (!id) {
      continue;
    }
    if (toCanonicalId(id) !== id) {
      return null;
    }
    try {
      const entity = await apiFetch<Person | TvSeries>(kind.endpoint, {
        notFound: 'null',
        params: { id },
        timeoutMs: LOOKUP_TIMEOUT_MS,
      });
      if (!entity || entity.isAdult) {
        return null;
      }
      return canonicalPath({ id }, entity, kind.toPath);
    } catch {
      // apiFetch has logged it; the page handles an outage itself
      return null;
    }
  }
  return null;
}
