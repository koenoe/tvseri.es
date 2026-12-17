import { TextLine } from '@/components/ui/ghost/ghosts';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';

import { SYNC_STRIP_BOX, SYNC_STRIP_LINE_2 } from './continueLayout';

const BOX = cn(SYNC_STRIP_BOX, GHOST_FILL);
const TILE = cn('size-9 rounded-10', GHOST_FILL);
const POSTER = cn('h-12 w-8 rounded-[5px]', GHOST_FILL);

/**
 * The first-sync strip's place (`SyncStrip`), in its own box: the logo
 * tile, its line, a poster and the count line. Its colours aren't known
 * before it streams in, so it is the placeholders' fill.
 */
export default function SyncStripGhost({
  className,
}: Readonly<{ className?: string }>) {
  const box = cn(BOX, className);
  return (
    <div className={box} data-placeholder="sync-strip">
      <span className={TILE} />
      <TextLine className="text-body-sm" width="w-56" />
      <span />
      <span className={SYNC_STRIP_LINE_2}>
        <span className={POSTER} />
        <TextLine className="text-meta" width="w-28" />
      </span>
    </div>
  );
}
