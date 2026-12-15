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
 * `GET /api/app/welcome/suggestions` and the web's
 * `GET /api/welcome/suggestions`: a paged list for a region and a set of
 * services, or a search. Public: nothing in it names the viewer, so the
 * CDN keeps one answer per URL. A search's answer depends on its words
 * alone; `step` and `services` are taken (older builds send them) and
 * dropped.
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
      region: RegionSchema,
      services: v.optional(v.string()),
      step: v.optional(v.picklist(['watched', 'watching'])),
    }),
    v.transform(({ q, region }) => ({ q, region })),
  ),
]);

export type WelcomeSuggestionsQuery = v.InferOutput<
  typeof WelcomeSuggestionsQuerySchema
>;

type Ask = Readonly<
  | {
      list: WelcomeList;
      page: number;
      region: string;
      services: ReadonlyArray<number>;
    }
  | { q: string; region: string }
>;

/**
 * The query string a client asks with, in the one spelling the schema
 * reads back (sorted services, upper-case region, normalised words), so
 * every client shares the CDN's copy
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
  }
  params.set('region', ask.region.trim().toUpperCase());
  if ('services' in ask && ask.services.length > 0) {
    const ids = [...new Set(ask.services)].sort((a, b) => a - b);
    params.set('services', ids.join(','));
  }
  return params.toString();
}
