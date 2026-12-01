import Link from 'next/link';
import type { ReactNode } from 'react';

import { seasonGlyph } from '@/components/ui/icon/glyphs';
import MetaItem from '@/components/ui/meta/MetaItem';
import MetaRow from '@/components/ui/meta/MetaRow';
import { GhostLine } from '@/components/ui/row/RowGhosts';
import { TILE_INSET } from '@/components/ui/tile/tileInset';
import cn from '@/lib/cn';
import { pluralCapped } from '@/lib/format/text';
import landingPath from '@/lib/routing/landingPath';

import { GENRE_TILES } from '../../_data/hubTiles';
import {
  GENRE_MASONRY,
  type MasonryItem,
  type MasonryRows,
  packMasonry,
} from '../../_data/masonry';

/** A genre tile: name (up to two lines) and count together at its bottom left; 80 tall on a phone, 112 from md */
const TILE = cn(
  'flex h-20 flex-col justify-end rounded-12 bg-white/4 md:h-28 md:rounded-14',
  TILE_INSET.compact.pad,
);
const LINK = cn(TILE, 'transition-colors duration-200 hover:bg-white/9');
const NAME =
  'line-clamp-2 shrink-0 text-[15px] leading-5 font-semibold md:text-body md:leading-6';
/**
 * The 6px between the name and the count, as a box that gives way: a phone
 * tile's 60px of room holds two lines of name (40) and the count (20) only
 * without it. Neither the name nor the count shrinks, so a one-line name
 * keeps its 6px and a two-line one is never cut.
 */
const NAME_GAP = <span aria-hidden className="h-1.5" />;
/** The count's line, never squeezed */
const COUNT_ROW = 'shrink-0 gap-3 text-caption max-md:[&_svg]:hidden';

/**
 * One packing's rows: each tile's width its weight in a flush row, never
 * under its label; where the screen is narrower than the packing, the row
 * wraps a tile onto a line of its own rather than squeeze it (reflow)
 */
function Rows({
  className,
  render,
  rows,
}: Readonly<{
  className: string;
  render: (key: string) => ReactNode;
  rows: MasonryRows;
}>) {
  return (
    <div className={className} role="list">
      {rows.map((row) => (
        <div
          className="flex flex-wrap gap-2.5 md:gap-3"
          key={row[0]?.key}
          role="presentation"
        >
          {row.map((tile) => {
            const style = {
              flexBasis: 0,
              flexGrow: tile.width,
              minWidth: Math.round(tile.min),
            };
            return (
              <div key={tile.key} role="listitem" style={style}>
                {render(tile.key)}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/**
 * Genre's masonry: a tile per `GENRE_TILES`, its width from √(series) on one
 * scale, packed into rows flush on both edges (`packMasonry`): three rows
 * from md, rows of two or three on a phone. Without counts every genre weighs
 * the same and the count's place stays (`placeholder` while they load).
 */
export default function GenreMasonry({
  counts,
  placeholder,
}: Readonly<{
  counts: Readonly<Record<string, number>> | null;
  /** in each count's place while the counts load */
  placeholder?: ReactNode;
}>) {
  const items: ReadonlyArray<MasonryItem> = GENRE_TILES.map((genre) => {
    const count = counts?.[genre.slug];
    return {
      key: genre.slug,
      label: genre.name,
      meta: count === undefined ? '' : pluralCapped(count, 'series', 'series'),
      value: counts ? (count ?? 0) : 1,
    };
  });
  const byKey = new Map(items.map((item) => [item.key, item]));
  const desktop = packMasonry(items, GENRE_MASONRY.desktop).rows;
  const phone = packMasonry(items, GENRE_MASONRY.phone).rows;
  const render = (key: string) => {
    const item = byKey.get(key);
    if (!item) {
      return null;
    }
    const href = landingPath('genre', key);
    return (
      <Link className={LINK} href={href}>
        <b className={NAME}>{item.label}</b>
        {NAME_GAP}
        {placeholder ?? (
          <MetaRow className={COUNT_ROW}>
            <MetaItem icon={seasonGlyph} iconSize={12}>
              {item.meta}
            </MetaItem>
          </MetaRow>
        )}
      </Link>
    );
  };
  return (
    <>
      <Rows
        className="flex flex-col gap-3 max-md:hidden"
        render={render}
        rows={desktop}
      />
      <Rows
        className="flex flex-col gap-2.5 md:hidden"
        render={render}
        rows={phone}
      />
    </>
  );
}

const COUNT_GHOST = (
  <GhostLine className="h-5 shrink-0" look="loading" width="w-20" />
);

/** Genre while its counts load: the names in their rows (every genre the same weight), a ghost per count */
export function GenreSkeleton() {
  return (
    <div aria-busy data-placeholder="genres">
      <GenreMasonry counts={null} placeholder={COUNT_GHOST} />
    </div>
  );
}
