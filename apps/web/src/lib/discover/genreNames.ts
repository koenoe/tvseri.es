import { genreName, landingSlugForId } from '@tvseri.es/constants';

/**
 * Genre names without a call to `/genres`: the names of the genre landings,
 * TMDB's own for its genres (`genreName` in @tvseri.es/constants).
 */

/** "Sci-Fi & Fantasy" for TMDB genre 10765; undefined for an unknown id */
export function genreNameById(id: number): string | undefined {
  const slug = landingSlugForId('genre', id);
  return slug ? genreName(slug) : undefined;
}
