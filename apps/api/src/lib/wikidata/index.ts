import type { PersonFamilyAndAwards } from '@tvseri.es/schemas';
import { readThroughStale } from '@/lib/db/cache/readThroughStale';
import { createInstrumentedFetch } from '@/lib/metrics/instrumented-fetch';
import { REFRESH_CLAIM_SECONDS } from '@/lib/person/lifetime';
import { breakerFor } from '@/lib/upstream/breaker';
import { budgetFor } from '@/lib/upstream/budget';
import { logWarn } from '@/utils/logWarn';

import {
  buildPersonQuery,
  toPersonFamilyAndAwards,
  type WikidataResults,
} from './person';

/**
 * A cold person query takes 0.5-7 s on Wikidata's query service (its own
 * cache answers a repeat in ~0.1 s). One try that long still answers inside
 * the web's 10 s after the person's stored TMDB details, and a slow answer
 * is stored instead of being cut off on every visit.
 */
const WIKIDATA_TIMEOUT = 8000;

/**
 * An instance serves one request at a time and a request asks Wikidata once,
 * so failures that each take up to 8 s are counted over a minute: five cold
 * persons in a row on a hanging Wikidata open the breaker, and the next ones
 * answer at once instead of waiting 8 s each.
 */
const breaker = breakerFor('wikidata', { failureWindowMs: 60_000 });

const $fetch = createInstrumentedFetch(
  'wikidata',
  {
    baseURL: 'https://query.wikidata.org',
    headers: {
      accept: 'application/sparql-results+json',
      // Wikidata asks for a descriptive User-Agent with a way to reach us
      'user-agent': 'tvseri.es/1.0 (https://www.tvseri.es)',
    },
  },
  {
    attemptTimeout: WIKIDATA_TIMEOUT,
    breaker,
    budget: budgetFor('wikidata'),
    retries: 0,
  },
);

const IMDB_PERSON_ID = /^nm\d{1,10}$/;
const FOUND_FRESH = 7 * 24 * 60 * 60;
const NOT_FOUND_FRESH = 24 * 60 * 60;
/** How long a copy is kept to stand in when Wikidata can't be asked */
const KEEP = 180 * 24 * 60 * 60;

const EMPTY_FAMILY_AND_AWARDS: PersonFamilyAndAwards = {
  awards: null,
  family: null,
};

/**
 * Spouse, children and awards from Wikidata (matched on the IMDb id): fresh
 * for 7 days, "nothing there" for 1 day; past that the stored copy is served
 * whenever Wikidata can't be asked (down, slow, its breaker open). Never
 * throws: with nothing stored and no answer it returns `{ ok: false }`.
 */
export const fetchPersonFamilyAndAwards = async (
  imdbId: string | undefined | null,
): Promise<Readonly<{ ok: boolean; value: PersonFamilyAndAwards }>> => {
  if (!imdbId || !IMDB_PERSON_ID.test(imdbId)) {
    return { ok: true, value: EMPTY_FAMILY_AND_AWARDS };
  }

  try {
    const value = await readThroughStale<PersonFamilyAndAwards | null>(
      `wikidata-person:v4:${imdbId}`,
      (found) => (found ? FOUND_FRESH : NOT_FOUND_FRESH),
      KEEP,
      async () => {
        const { data, error } = await $fetch<WikidataResults>('/sparql', {
          query: { format: 'json', query: buildPersonQuery(imdbId) },
        });
        if (error) {
          throw new Error(`Wikidata HTTP error status: ${error.status}`);
        }
        return toPersonFamilyAndAwards(data ?? {});
      },
      { singleFlightSeconds: REFRESH_CLAIM_SECONDS },
    );
    return { ok: true, value: value ?? EMPTY_FAMILY_AND_AWARDS };
  } catch (error) {
    logWarn('Wikidata lookup failed, showing no family or awards', error);
    return { ok: false, value: EMPTY_FAMILY_AND_AWARDS };
  }
};
