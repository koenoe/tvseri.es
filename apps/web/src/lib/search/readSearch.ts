import 'server-only';

import type * as v from 'valibot';

import { apiFetch } from '@/lib/api/client';

import { SearchViewSchema } from './searchView';

/**
 * The API's `GET /search` for a normalised query, trimmed by `schema` to
 * what the caller draws: the one read behind the web's `/api/search`, the
 * app's `/api/app/search` and the welcome's search. No `use cache` (one
 * entry per query would be high cardinality): the API's CDN holds each
 * answer for the `medium` life, so a repeated query never reaches TMDB.
 */
export const readSearchAs = <S extends v.GenericSchema>(q: string, schema: S) =>
  apiFetch('/search', { query: { q }, schema });

/** The search overlay's trim (`SearchViewSchema`) */
export const readSearch = (q: string) => readSearchAs(q, SearchViewSchema);
