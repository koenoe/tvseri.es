import { GRID_GAP } from '@/components/ui/tile/grid/tileGrid';

/** What the all-shows grid draws per show: the poster, the title and one meta line */
export type GridShow = Readonly<{
  id: number;
  poster: string | null;
  /** "4h 48m"; null when there is none */
  runtime: string | null;
  slug: string;
  title: string;
}>;

/**
 * The all-shows grid's columns, across the page's 1216: 3 on a phone, 4
 * from 640, then 5 and 6 (about the Library's 158px tile, where the
 * Library's column holds 4 or 5). The gaps are the Library's (`GRID_GAP`).
 */
export const SHOW_GRID = `grid ${GRID_GAP} grid-cols-3 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-6`;

/** A tile's width at each column count, for `next/image` */
export const SHOW_GRID_SIZES =
  '(min-width: 1280px) 190px, (min-width: 1024px) 19vw, (min-width: 768px) 19vw, (min-width: 640px) 23vw, 31vw';
