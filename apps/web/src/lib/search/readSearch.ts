import 'server-only';

import { apiFetch } from '@/lib/api/client';

import { SearchViewSchema } from './searchView';

/**
 * The API's `GET /search` for a normalised query, trimmed to what a search
 * draws (`SearchViewSchema`): the one read behind the web's `/api/search`
 * and the app's `/api/app/search`. No `use cache` (one entry per query
 * would be high cardinality): the API's CDN holds each answer for the
 * `medium` life, so a repeated query never reaches TMDB.
 */
export const readSearch = (q: string) =>
  apiFetch('/search', { query: { q }, schema: SearchViewSchema });
