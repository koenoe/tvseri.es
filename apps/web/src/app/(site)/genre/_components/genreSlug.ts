import { genreName } from '@tvseri.es/constants';
import { notFound } from 'next/navigation';

/**
 * A genre landing's name (a TMDB genre, or a genre TMDB only has as a
 * keyword); `notFound()` for a slug that isn't a genre landing.
 */
export function genreForSlug(slug: string): Readonly<{ name: string }> {
  const name = genreName(slug);
  if (!name) {
    notFound();
  }
  return { name };
}
