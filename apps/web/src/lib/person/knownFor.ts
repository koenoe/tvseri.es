import type { PersonKnownForItem } from '@tvseri.es/schemas';
import showPath from '@/lib/routing/showPath';

/**
 * A Known for poster as the page draws it. The API ranks the five and words
 * their lines (`GET /person/:id/known-for/ranked`); the web adds the link
 * and the label.
 */
export type KnownForTile = Readonly<{
  id: number;
  title: string;
  poster: string;
  /** Series only: films are not clickable */
  href?: string;
  line1: string;
  line2: string;
  aria: string;
}>;

export const toKnownForTile = (item: PersonKnownForItem): KnownForTile => ({
  aria: [item.title, item.line1, item.line2].filter(Boolean).join(', '),
  ...(item.kind === 'series' && { href: showPath(item.id, item.slug) }),
  id: item.id,
  line1: item.line1,
  line2: item.line2,
  poster: item.posterImage,
  title: item.title,
});
