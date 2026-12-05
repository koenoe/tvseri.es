import { LANDING_SLUGS, type LandingType } from '@tvseri.es/constants';

/**
 * Every slug of a landing type, for `generateStaticParams`. A landing that
 * isn't prerendered serves the route's fallback shell to a link's segment
 * prefetch, flagged as one the server will upgrade: Next re-requests it every
 * 2s, up to 3 times, and Vercel never upgrades the `.segments` copies, so each
 * prefetch of it cost up to 4 requests (`e2e/prefetch-retries.spec.ts`).
 *
 * Country (249) and language (185) have none at all instead: the build
 * would read TMDB for 434 more pages, nearly all rarely visited.
 */
export const everyLanding = (
  type: Exclude<LandingType, 'country' | 'language'>,
  // a mutable array: Next's type for `generateStaticParams`
): Array<Readonly<{ slug: string }>> =>
  LANDING_SLUGS[type].map((slug) => ({ slug }));
