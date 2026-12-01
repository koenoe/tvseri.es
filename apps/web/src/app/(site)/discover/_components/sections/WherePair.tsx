import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { arrowRightGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import { GhostLine } from '@/components/ui/row/RowGhosts';
import RowLink from '@/components/ui/row/RowLink';
import type { HubTileView } from '../../_data/hubTileModel';
import { type LinkTileEntry, SECTION_GLYPHS } from '../../_data/hubTiles';
import TileGhost from '../tile/TileGhost';

type Half = 'country' | 'language';

const HALF_LABELS: Readonly<Record<Half, string>> = {
  country: 'Country',
  language: 'Language',
};

/** The phone's "All" row is shorter than the tile's name: "All 61" */
const shortAll = (name: string) => name.replace(/ countries$/, '');

/** Desktop: the half's lead tile 230 tall across its three columns, then three at 160 */
export const WHERE_LEAD = 'col-span-3 h-57.5';
export const WHERE_REST = 'h-40';

/** One half's tiles as its pieces: the lead, the three after it, and its "All" page */
export type WhereHalf = Readonly<{
  /** the four tiles, as each breakpoint draws them */
  tiles: ReadonlyArray<ReactNode>;
  rows: ReadonlyArray<ReactNode>;
  all: Readonly<{ href: string; name: string }>;
}>;

function HalfHead({
  all,
  half,
}: Readonly<{ all?: WhereHalf['all']; half: Half }>) {
  return (
    <div className="mb-3.5 flex items-center justify-between gap-3">
      <h3 className="flex items-center gap-1.5 text-body font-semibold">
        <Icon glyph={SECTION_GLYPHS[half]} size={15} />
        {HALF_LABELS[half]}
      </h3>
      {all ? <RowLink href={all.href} label={all.name} /> : null}
    </div>
  );
}

/** A phone row: the tile's art as a thumbnail, its name and count */
export function WhereRow({ tile }: Readonly<{ tile: HubTileView }>) {
  const image = tile.look.kind === 'backdrop' ? tile.look.image : null;
  const position =
    tile.look.kind === 'backdrop'
      ? { objectPosition: tile.look.position }
      : undefined;
  return (
    <Link
      className="grid min-h-14 grid-cols-[40px_minmax(0,1fr)] items-center gap-2.5 border-t border-white/7 py-2"
      href={tile.href}
    >
      <span
        aria-hidden
        className="relative size-10 overflow-hidden rounded-8 bg-white/6 after:absolute after:inset-0 after:rounded-[inherit] after:shadow-image-rim"
      >
        {image ? (
          <Image
            alt=""
            className="object-cover saturate-80"
            fill
            sizes="40px"
            src={image}
            style={position}
          />
        ) : null}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="text-[13.5px] leading-4.5 font-semibold">
          {tile.name}
        </span>
        <span className="text-[12px] leading-4 text-white/60">{tile.line}</span>
      </span>
    </Link>
  );
}

/** A phone row while it loads */
function WhereRowGhost() {
  return (
    <span className="grid min-h-14 grid-cols-[40px_minmax(0,1fr)] items-center gap-2.5 border-t border-white/7 py-2">
      <TileGhost className="size-10 rounded-8" look="loading" size="compact" />
      <span className="flex flex-col">
        <GhostLine className="h-4.5" look="loading" width="w-3/4" />
        <GhostLine className="h-4" look="loading" width="w-1/2" />
      </span>
    </span>
  );
}

/**
 * Country and language as a pair. Desktop: two halves, each its lead tile
 * over three and its "All" pill; a phone: two short lists side by side
 * (Letterboxd's "Browse by" rows), the "All" page the last row.
 */
export default function WherePair({
  halves,
}: Readonly<{ halves: Readonly<Record<Half, WhereHalf>> }>) {
  const sides: ReadonlyArray<Half> = ['country', 'language'];
  // A phone's two lists share one grid's rows (subgrid): a name that wraps
  // ("Denmark and Sweden") makes its row taller on both sides, so the rows,
  // their rules and the "All" links stay level across the columns
  const lines = Math.max(...sides.map((half) => halves[half].rows.length));
  const phoneRows = { gridTemplateRows: `repeat(${lines + 2}, auto)` };
  const allRow = { gridRow: lines + 2 };
  return (
    <>
      <div className="grid grid-cols-2 gap-8 max-md:hidden">
        {sides.map((half) => (
          <div className="min-w-0" key={half}>
            <HalfHead all={halves[half].all} half={half} />
            <div className="grid grid-cols-3 gap-3">{halves[half].tiles}</div>
          </div>
        ))}
      </div>
      <div
        className="grid grid-cols-[minmax(0,1fr)_1px_minmax(0,1fr)] gap-x-3 md:hidden"
        style={phoneRows}
      >
        {sides.map((half, index) => {
          const { all } = halves[half];
          const column = (
            <div
              className="row-span-full grid min-w-0 grid-rows-subgrid"
              key={half}
            >
              <h3 className="mb-1 flex h-7 items-center gap-1.5 text-[15px] leading-5 font-semibold">
                <Icon glyph={SECTION_GLYPHS[half]} size={14} />
                {HALF_LABELS[half]}
              </h3>
              {halves[half].rows}
              <Link
                aria-label={all.name}
                className="flex min-h-12 items-center gap-2 border-t border-white/7 text-meta font-medium text-white/80"
                href={all.href}
                style={allRow}
              >
                <Icon glyph={arrowRightGlyph} size={14} />
                {shortAll(all.name)}
              </Link>
            </div>
          );
          return index === 0
            ? [
                column,
                <i
                  aria-hidden
                  className="row-span-full bg-white/8"
                  key="rule"
                />,
              ]
            : column;
        })}
      </div>
    </>
  );
}

const ghostHalf = (entries: ReadonlyArray<LinkTileEntry>): WhereHalf => {
  const last = entries.at(-1);
  return {
    all: { href: last?.href ?? '', name: last?.name ?? '' },
    rows: entries
      .slice(0, -1)
      .map((entry) => <WhereRowGhost key={entry.href} />),
    tiles: entries
      .slice(0, -1)
      .map((entry, index) => (
        <TileGhost
          className={index === 0 ? WHERE_LEAD : WHERE_REST}
          key={entry.href}
          look="loading"
          size={index === 0 ? 'big' : 'compact'}
        />
      )),
  };
};

/** The pair while its counts load: the names, "All" links and every tile's place */
export function WhereSkeleton({
  country,
  language,
}: Readonly<{
  country: ReadonlyArray<LinkTileEntry>;
  language: ReadonlyArray<LinkTileEntry>;
}>) {
  const halves = { country: ghostHalf(country), language: ghostHalf(language) };
  return (
    <div aria-busy data-placeholder="where">
      <WherePair halves={halves} />
    </div>
  );
}
