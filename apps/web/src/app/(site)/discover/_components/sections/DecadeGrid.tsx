import type { ReactNode } from 'react';

import { calendarGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import cn from '@/lib/cn';

import { DECADE_TILES } from '../../_data/hubTiles';
import TileGhost from '../tile/TileGhost';
import type { LensTileSize } from '../tile/tileStyles';
import Ruler from './Ruler';
import { SNAP_ROW, SNAP_ROW_LEFT } from './snapRow';

/** The decades' names, oldest first: the reading order everywhere */
const OLDEST_FIRST = [...DECADE_TILES].reverse().map((entry) => entry.name);

type Place = Readonly<{
  /** the phone's ruler, where the decade starts */
  from: string;
  /** a phone row opens at now: the newest is drawn first from the right (`order` in a reversed row) */
  order: string;
  /** desktop: the grid cell (two columns of two, 2020s the tall third) */
  cell: string;
  /** the phone's door: 2020s wider */
  width: string;
}>;

const PLACES: Readonly<Record<string, Place>> = {
  '1990s': {
    cell: 'md:col-start-1 md:row-start-2',
    from: '1990',
    order: 'order-4',
    width: 'w-37.5',
  },
  '2000s': {
    cell: 'md:col-start-2 md:row-start-1',
    from: '2000',
    order: 'order-3',
    width: 'w-37.5',
  },
  '2010s': {
    cell: 'md:col-start-2 md:row-start-2',
    from: '2010',
    order: 'order-2',
    width: 'w-37.5',
  },
  '2020s': {
    cell: 'md:col-start-3 md:row-span-2 md:row-start-1',
    from: '2020',
    order: 'order-1',
    width: 'w-55',
  },
  'Before 1990': {
    cell: 'md:col-start-1 md:row-start-1',
    from: '1989 and older',
    order: 'order-5',
    width: 'w-37.5',
  },
};

const NEWEST = '2020s';

/** The lead decade (2020s) is the big tile; the others small */
export const decadeTileSize = (name: string): LensTileSize =>
  name === NEWEST ? 'big' : 'small';

/** A door's height: 150 on a phone; on desktop its grid cell's */
export const DECADE_TILE_HEIGHT = 'h-37.5 md:h-full';

/** Desktop: the year axis over the grid's three columns */
function YearAxis() {
  const spans = ['Before 2000', '2000 to 2019', '2020 to now'];
  return (
    <div
      aria-hidden
      className="mb-3.5 grid grid-cols-[1fr_1fr_2fr] gap-4 max-md:hidden"
    >
      {spans.map((label) => (
        <span className="flex flex-col gap-2" key={label}>
          <span className="flex items-center gap-1.5 text-meta font-medium text-white/80">
            <Icon glyph={calendarGlyph} size={13} />
            {label}
          </span>
          <span className="h-1 rounded-2 bg-white/14" />
        </span>
      ))}
    </div>
  );
}

export type DecadeCell = Readonly<{ name: string; tile: ReactNode }>;

/**
 * Decade's shape: the decades on a year axis, oldest on the left, the
 * newest the biggest. A phone's row opens at now and swipes back in time
 * (a reversed row, so no script), its ruler scrolling with the doors; the
 * reading order is oldest first everywhere.
 */
export default function DecadeGrid({
  cells,
}: Readonly<{ cells: ReadonlyArray<DecadeCell> }>) {
  const byName = new Map(cells.map((cell) => [cell.name, cell.tile]));
  const rowClass = cn(
    SNAP_ROW,
    SNAP_ROW_LEFT,
    'flex-row-reverse md:m-0 md:grid md:grid-cols-[1fr_1fr_2fr] md:grid-rows-[252px_252px] md:gap-4 md:overflow-visible md:p-0',
  );
  return (
    <div>
      <YearAxis />
      <ul className={rowClass}>
        {OLDEST_FIRST.map((name) => {
          const place = PLACES[name];
          if (!place) {
            return null;
          }
          const newest = name === NEWEST;
          const cellClass = cn(
            'flex shrink-0 snap-end flex-col md:order-none md:w-auto',
            place.order,
            place.width,
            place.cell,
          );
          const now = newest ? (
            <span className="absolute right-0 bottom-1.25 text-[12px] leading-4 font-medium text-white/72">
              now
            </span>
          ) : null;
          return (
            <li className={cellClass} key={name}>
              <span className="md:hidden">
                <Ruler end={now} join={!newest}>
                  {place.from}
                </Ruler>
              </span>
              {byName.get(name)}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const ghostCells = DECADE_TILES.map((entry) => ({
  name: entry.name,
  tile: (
    <TileGhost
      className={DECADE_TILE_HEIGHT}
      look="loading"
      size={decadeTileSize(entry.name)}
    />
  ),
}));

/** Decade while Before 1990's count loads: the axis, the rulers and a ghost per door */
export function DecadeSkeleton() {
  return (
    <div aria-busy data-placeholder="decade">
      <DecadeGrid cells={ghostCells} />
    </div>
  );
}
