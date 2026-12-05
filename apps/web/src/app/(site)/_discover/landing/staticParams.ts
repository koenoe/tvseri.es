import { LANDING_SLUGS } from '@tvseri.es/constants';

/**
 * Every slug of a landing type that prerenders them all, for
 * `generateStaticParams`. A route that prerenders only some slugs serves the
 * others' link prefetches its fallback shell, which Next re-requests every
 * 2s and Vercel never upgrades (`e2e/prefetch-retries.spec.ts`), so a type
 * prerenders all of its slugs or none. Genre (the most-visited landings)
 * and decade are a few dozen pages; theme, network, country and language
 * would cost the build hundreds of API reads, so they have no seed.
 */
export const everyLanding = (
  type: 'decade' | 'genre',
  // a mutable array: Next's type for `generateStaticParams`
): Array<Readonly<{ slug: string }>> =>
  LANDING_SLUGS[type].map((slug) => ({ slug }));
