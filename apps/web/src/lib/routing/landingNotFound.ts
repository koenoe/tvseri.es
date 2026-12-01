import { LANDING_SLUGS, LANDING_TYPES } from '@tvseri.es/constants';
// the lengths' own entry, not the barrel: `next.config.ts` loads this in
// plain Node, and the barrel pulls in modules it can't load there
import { DURATION_BUCKETS } from '@tvseri.es/schemas/duration';

/** Escapes a slug for a path-to-regexp pattern (slugs are `[a-z0-9-]` today) */
const escapeSlug = (slug: string) =>
  slug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const notFoundBeyond = (segment: string, slugs: ReadonlyArray<string>) => ({
  destination: '/_not-found',
  source: `/${segment}/:slug((?!(?:${slugs.map(escapeSlug).join('|')})$)[^/]+)`,
});

/**
 * One `beforeFiles` rewrite per landing type: a slug without a landing
 * (`/genre/junk`, `/country/zz`, `/decade/2015s`) is served the static,
 * prerendered 404 without running a function or writing an ISR entry, the
 * same way as `NOT_FOUND_REWRITE`. The slug lists come from
 * `@tvseri.es/constants`, so a new landing needs no change here. The pages
 * keep their `notFound()` as the second guard.
 *
 * Next and Vercel match rewrites without case, so another case of a known
 * slug (`/country/GB`) passes and its page answers the 404.
 * Discover's Duration landings (`/duration/one-season`) get the same.
 */
export const LANDING_NOT_FOUND_REWRITES = [
  ...LANDING_TYPES.map((type) => notFoundBeyond(type, LANDING_SLUGS[type])),
  notFoundBeyond('duration', DURATION_BUCKETS),
];
