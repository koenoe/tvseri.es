import type { DurationBucket } from '@tvseri.es/schemas';
import { DURATION_BUCKETS } from '@tvseri.es/schemas';
import type { ReactNode } from 'react';
import { DURATION_TILES } from '@/app/(site)/_discover/data/durationTiles';
import {
  checkGlyph,
  chevronRightGlyph,
  clockGlyph,
} from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import { RowErrorCard } from '@/components/ui/row/RowError';
import cn from '@/lib/cn';
import TileGhost from '../tile/TileGhost';
import Ruler from './Ruler';
import { SNAP_ROW, SNAP_ROW_RIGHT } from './snapRow';

/** The one length that isn't a length: ended series, set apart */
const ENDED: DurationBucket = 'complete-stories';

/**
 * Each door's width: on a phone fixed, so the next is cut at the edge; from
 * lg its share of the row (ordinal, not to scale: the lengths mix hours and
 * seasons), a longer watch a wider door; the ended series a fixed 208
 */
const CELL: Readonly<Record<DurationBucket, string>> = {
  'complete-stories': 'w-39 lg:w-52',
  'long-haul': 'w-56 lg:grow-[3.7]',
  'one-season': 'w-46 lg:grow-[2.9]',
  'one-weekend': 'w-40 lg:grow-[2.4]',
  'under-6-hours': 'w-35 lg:grow-[2]',
};

/** A door's tile height: 172 on a phone, 260 from lg */
export const DURATION_TILE_HEIGHT = 'h-43 lg:h-65';

export type DurationCell = Readonly<{
  bucket: DurationBucket;
  tile: ReactNode;
}>;

/** Where a length's stretch of the ruler starts and how it ends */
function LengthRuler({
  bucket,
  first,
  last,
}: Readonly<{ bucket: DurationBucket; first: boolean; last: boolean }>) {
  const { range } = DURATION_TILES[bucket];
  if (bucket === ENDED) {
    return (
      <Ruler off>
        <Icon glyph={checkGlyph} size={12} />
        {range}
      </Ruler>
    );
  }
  const end = last ? (
    <span className="absolute -right-px -bottom-1.5 text-white/60">
      <Icon glyph={chevronRightGlyph} size={11} />
    </span>
  ) : null;
  return (
    <Ruler end={end} join={!last}>
      {first ? <Icon glyph={clockGlyph} size={12} /> : null}
      {range}
    </Ruler>
  );
}

/**
 * Duration's shape: four lengths on one ruler, shortest first, a wider door
 * for a longer watch; the ended series apart, past a hairline. A phone's
 * row swipes; from lg the doors share the column. `cells` in the buckets'
 * order (a bucket without enough shows is left out by the caller).
 */
export default function DurationRow({
  cells,
}: Readonly<{ cells: ReadonlyArray<DurationCell> }>) {
  const lengths = cells.filter((cell) => cell.bucket !== ENDED);
  const ended = cells.find((cell) => cell.bucket === ENDED);
  const rowClass = cn(
    SNAP_ROW,
    SNAP_ROW_RIGHT,
    'lg:m-0 lg:gap-4 lg:overflow-visible lg:p-0',
  );
  return (
    <ul className={rowClass}>
      {lengths.map((cell, index) => {
        const cellClass = cn(
          'flex shrink-0 snap-start flex-col lg:min-w-0 lg:shrink lg:basis-0',
          CELL[cell.bucket],
        );
        return (
          <li className={cellClass} key={cell.bucket}>
            <LengthRuler
              bucket={cell.bucket}
              first={index === 0}
              last={index === lengths.length - 1}
            />
            {cell.tile}
          </li>
        );
      })}
      {ended ? (
        <>
          <li
            aria-hidden
            className="mt-7.5 w-px shrink-0 self-stretch bg-white/10 lg:mt-9"
          />
          <li className={cn('flex shrink-0 snap-start flex-col', CELL[ENDED])}>
            <LengthRuler bucket={ENDED} first={false} last={false} />
            {ended.tile}
          </li>
        </>
      ) : null}
    </ul>
  );
}

const ghostCells = (look: 'failed' | 'loading') =>
  DURATION_BUCKETS.map((bucket) => ({
    bucket,
    tile: (
      <TileGhost className={DURATION_TILE_HEIGHT} look={look} size="compact" />
    ),
  }));

/** Duration while its tiles load: the ruler as it will be, a ghost per door */
export function DurationSkeleton() {
  return (
    <div aria-busy data-placeholder="duration">
      <DurationRow cells={ghostCells('loading')} />
    </div>
  );
}

/** Duration without its tiles (the API's): dashed doors under the failed card */
export function DurationFailed() {
  return (
    <div className="relative">
      <div aria-hidden inert>
        <DurationRow cells={ghostCells('failed')} />
      </div>
      <RowErrorCard state="unavailable" title="Duration" />
    </div>
  );
}
