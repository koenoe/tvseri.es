import {
  keywordLanding,
  type LandingType,
  landingFilter,
  landingSlugForId,
} from '@tvseri.es/constants';

export default function landingPath(type: LandingType, slug: string): string {
  return `/${type}/${slug}`;
}

type LinkableType = Exclude<LandingType, 'decade'>;

/**
 * The landing for a value a show carries: a TMDB genre, keyword (theme) or
 * network id, or an ISO 3166-1 country / ISO 639-1 language code. Undefined
 * when that value has no landing: render it as text, not a link.
 *
 * @example
 * landingPathFor('genre', 80) // '/genre/crime'
 * landingPathFor('network', 49) // '/network/hbo'
 * landingPathFor('country', 'GB') // '/country/gb'
 */
export function landingPathFor(
  type: LinkableType,
  value: number | string,
): string | undefined {
  if (type === 'genre' || type === 'theme' || type === 'network') {
    const slug = landingSlugForId(type, Number(value));
    return slug ? landingPath(type, slug) : undefined;
  }
  const slug = String(value).toLowerCase();
  return slug && landingFilter(type, slug)
    ? landingPath(type, slug)
    : undefined;
}

/**
 * The landing a series' TMDB keyword leads to: its theme's, or the genre
 * TMDB only has as a keyword (`/genre/horror`); undefined for the rest,
 * which stay plain chips.
 *
 * @example
 * keywordLandingPath(4565) // '/theme/dystopia'
 */
export function keywordLandingPath(id: number): string | undefined {
  const landing = keywordLanding(id);
  return landing ? landingPath(landing.type, landing.slug) : undefined;
}
