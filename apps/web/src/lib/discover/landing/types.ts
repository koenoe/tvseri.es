import type { TileShow } from '../data/tileShow';

/** A landing chip: a link to another landing (`LandingChips`, the index pages) */
export type LandingChip = Readonly<{ href: string; label: string }>;

/** One series of a ranked list (`RankedList`) */
export type RankedShow = Readonly<{
  id: number;
  slug: string;
  title: string;
  year: number | null;
  network: string | null;
}>;

/** What a landing's poster row sends to the client per show */
export type RowShow = Readonly<
  Pick<TileShow, 'id' | 'poster' | 'slug' | 'title'>
>;

export const toRowShow = ({ id, poster, slug, title }: RowShow): RowShow => ({
  id,
  poster,
  slug,
  title,
});
