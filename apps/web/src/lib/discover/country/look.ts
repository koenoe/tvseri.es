import 'server-only';

import { landingFilter } from '@tvseri.es/constants';

import { isUnavailable } from '@/lib/cache/unavailable';
import { getLandingColour } from '../data/leadColour';
import { getWhereToStart } from '../data/whereToStart';
import { landingLook } from '../landingLook';

/** Hand-picked grounds; every other country takes its favourite show's (`countryGround`) */
const GROUNDS: Readonly<Record<string, string>> = {
  dk: '#161c20',
  kr: '#171a21',
};
const DEFAULT_GROUND = '#171b1f';

/** A country landing's slug: a lower-case ISO 3166-1 code with a landing */
export const isCountrySlug = (slug: string) =>
  slug === slug.toLowerCase() && Boolean(landingFilter('country', slug));

/**
 * A country without a hand-picked ground stands on its own ground, from its
 * favourite show (Where to start's first, the same cached picks), so every
 * landing is its own; the UK's ground when it has none. No cache scope of its
 * own: the cached reads' lives set the page's (see `genreLook`).
 */
export async function countryGround(slug: string): Promise<string> {
  const hand = GROUNDS[slug];
  if (hand) {
    return hand;
  }
  const picks = await getWhereToStart('country', slug.toUpperCase());
  const ids = isUnavailable(picks)
    ? []
    : picks.filter((pick) => pick.kind === 'favourite').map((pick) => pick.id);
  const colour = await getLandingColour(ids);
  return landingLook(colour, { ground: DEFAULT_GROUND }).ground;
}
