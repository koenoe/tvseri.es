import {
  CountryCodeSchema,
  idListSchema,
  MAX_WATCH_PROVIDERS,
  type WelcomeList,
  WelcomeListSchema,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

import { MAX_QUERY_LENGTH, searchKey } from '@/lib/search/searchKey';

/** As far as Show more can page (12 a page) */
const MAX_PAGE = 20;

/** Any case in, `GB` out */
const RegionSchema = v.pipe(
  v.string(),
  v.trim(),
  v.toUpperCase(),
  CountryCodeSchema,
);

/** TMDB provider ids in numeric order, each once: one set, one answer */
const ServicesSchema = v.pipe(
  idListSchema(MAX_WATCH_PROVIDERS),
  v.transform((ids) => [...ids].sort((a, b) => a - b)),
);

/**
 * Where a welcome read is for: a region and the services picked there.
 * The public card (`/api/welcome/series/:id`) reads it alone (its region;
 * older bundles send services too).
 */
export const WelcomeScopeSchema = v.pipe(
  v.strictObject({
    region: RegionSchema,
    services: v.optional(ServicesSchema),
  }),
  v.transform(({ region, services = [] }) => ({ region, services })),
);

export type WelcomeScope = Readonly<{
  region: string;
  services: ReadonlyArray<number>;
}>;

/**
 * `GET /api/app/welcome/suggestions` and the web's
 * `GET /api/welcome/suggestions`: a paged list for a region and a set of
 * services, or a search. Public: nothing in it names the viewer, so the
 * CDN keeps one answer per URL. A search's answer depends on its words
 * alone; `region`, `step` and `services` are taken (older builds send
 * them) and dropped.
 */
export const WelcomeSuggestionsQuerySchema = v.union([
  v.pipe(
    v.strictObject({
      list: WelcomeListSchema,
      page: v.optional(
        v.pipe(
          v.string(),
          v.toNumber(),
          v.integer(),
          v.minValue(1),
          v.maxValue(MAX_PAGE),
        ),
        '1',
      ),
      region: RegionSchema,
      services: v.optional(ServicesSchema),
    }),
    v.transform(({ services = [], ...rest }) => ({ ...rest, services })),
  ),
  v.pipe(
    v.strictObject({
      q: v.pipe(
        v.string(),
        v.maxLength(MAX_QUERY_LENGTH),
        v.transform(searchKey),
        v.minLength(1),
      ),
      region: v.optional(v.string()),
      services: v.optional(v.string()),
      step: v.optional(v.picklist(['watched', 'watching'])),
    }),
    v.transform(({ q }) => ({ q })),
  ),
]);

export type WelcomeSuggestionsQuery = v.InferOutput<
  typeof WelcomeSuggestionsQuerySchema
>;

type Ask = Readonly<
  (WelcomeScope & { list: WelcomeList; page: number }) | { q: string }
>;

/**
 * The lists whose order reads the member's services (their catalogues,
 * `listOrder`); top rated and trending are the same whatever they pick
 */
const SERVICE_LISTS: ReadonlySet<WelcomeList> = new Set([
  'on-your-services',
  'watching',
]);

/** The scope in its one spelling: upper-case region, services sorted, each once */
function setScope(params: URLSearchParams, scope: Partial<WelcomeScope>) {
  params.set('region', (scope.region ?? '').trim().toUpperCase());
  if (scope.services && scope.services.length > 0) {
    const ids = [...new Set(scope.services)].sort((a, b) => a - b);
    params.set('services', ids.join(','));
  }
}

/** A scope's query string, as `WelcomeScopeSchema` reads it back */
export function scopeSearch(scope: WelcomeScope): string {
  const params = new URLSearchParams();
  setScope(params, scope);
  return params.toString();
}

/**
 * The series card's query string: the region alone. Where it streams is
 * read for the region and the member's own service picked on the client
 * (`cardFor`), so the CDN keeps one copy per region, not one per set of
 * services.
 */
export function cardSearch(scope: WelcomeScope): string {
  const params = new URLSearchParams();
  setScope(params, { region: scope.region });
  return params.toString();
}

/**
 * The query string a client asks with, in the one spelling the schema
 * reads back (sorted services, upper-case region, normalised words) and
 * only what the answer reads, so every client shares the CDN's copy
 */
export function suggestionsSearch(ask: Ask): string {
  const params = new URLSearchParams();
  if ('q' in ask) {
    params.set('q', searchKey(ask.q));
  } else {
    params.set('list', ask.list);
    if (ask.page > 1) {
      params.set('page', String(ask.page));
    }
    setScope(params, {
      region: ask.region,
      services: SERVICE_LISTS.has(ask.list) ? ask.services : [],
    });
  }
  return params.toString();
}
