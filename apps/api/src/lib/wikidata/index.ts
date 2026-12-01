import type { PersonFamilyAndAwards } from '@tvseri.es/schemas';
import { readThroughStale } from '@/lib/db/cache/readThroughStale';
import { createInstrumentedFetch } from '@/lib/metrics/instrumented-fetch';
import { REFRESH_CLAIM_SECONDS } from '@/lib/person/lifetime';
import { breakerFor } from '@/lib/upstream/breaker';
import { budgetFor } from '@/lib/upstream/budget';
import { logWarn } from '@/utils/logWarn';
import { within } from '@/utils/within';

import {
  buildPersonQuery,
  toPersonFamilyAndAwards,
  type WikidataResults,
} from './person';

/**
 * A cold person query takes 0.5-7 s on Wikidata's query service (its own
 * cache answers a repeat in ~0.1 s). One try that long is stored when it
 * lands, so a slow answer isn't cut off on every visit; the visitor who
 * started it doesn't wait for it (`ANSWER_WITHIN`).
 */
const WIKIDATA_TIMEOUT = 8000;

/**
 * How long a request waits for Wikidata. Family and awards are a side panel:
 * a slow query (p95 6 s) held the web's function and this Lambda for seconds.
 * Past this the answer is the stored copy (a stale one is served at once) or
 * `ok: false`, which the web shows as unavailable and asks again 30 s later;
 * the query keeps running and stores its answer for that visit.
 */
const ANSWER_WITHIN = 800;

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
    const outcome = await within(lookup(imdbId), ANSWER_WITHIN);
    if (outcome.timedOut) {
      return { ok: false, value: EMPTY_FAMILY_AND_AWARDS };
    }
    return { ok: true, value: outcome.value ?? EMPTY_FAMILY_AND_AWARDS };
  } catch (error) {
    logWarn('Wikidata lookup failed, showing no family or awards', error);
    return { ok: false, value: EMPTY_FAMILY_AND_AWARDS };
  }
};

/**
 * One lookup per person on an instance at a time: a visitor who gave up on a
 * slow query and a second one asking meanwhile share it, not each ask
 * Wikidata (whose budget is two at once).
 */
const lookups = new Map<string, Promise<PersonFamilyAndAwards | null>>();

const lookup = (imdbId: string) => {
  const running = lookups.get(imdbId);
  if (running) {
    return running;
  }
  const started = readThroughStale<PersonFamilyAndAwards | null>(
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
    // A stale copy is served once the refresh has had half the budget
    { singleFlightSeconds: REFRESH_CLAIM_SECONDS, waitMs: ANSWER_WITHIN / 2 },
  ).finally(() => lookups.delete(imdbId));
  // Nobody may be waiting any more when it fails
  started.catch(() => undefined);
  lookups.set(imdbId, started);
  return started;
};
