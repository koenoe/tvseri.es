import type { TileShow } from '@/app/(site)/_discover/data/tileShow';

/**
 * A poster in the hub (Essentials): title and year alone (no score under a
 * poster: the product's rating is the star and a score out of ten,
 * `lib/format/rating`, and only where a row is about the score).
 */
export type HubShow = Readonly<{
  id: number;
  slug: string;
  title: string;
  poster: string | null;
  year: number | null;
}>;

export const withYear = (show: TileShow): HubShow => ({
  id: show.id,
  poster: show.poster,
  slug: show.slug,
  title: show.title,
  year: show.year,
});
