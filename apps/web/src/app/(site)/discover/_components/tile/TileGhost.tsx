import { GHOST_LOOK, GhostLine } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';

import { type LensTileSize, tileCaption } from './tileStyles';

const NAME_GHOST: Readonly<Record<LensTileSize, string>> = {
  big: 'h-7 md:h-10',
  compact: 'h-7 md:h-6',
  small: 'h-7 md:h-8',
};

/**
 * A lens tile while it loads (or failed: dashed): its box at the size its
 * place gives it (`className`), and while loading its name and line as bars
 * where `LensTileBody` puts them
 */
export default function TileGhost({
  className,
  look,
  size,
}: Readonly<{
  className?: string;
  look: 'failed' | 'loading';
  size: LensTileSize;
}>) {
  const slotClass = cn(
    'relative block rounded-12 md:rounded-14',
    GHOST_LOOK[look],
    className,
  );
  return (
    <span aria-hidden className={slotClass}>
      {look === 'loading' ? (
        <span className={tileCaption(size)}>
          <GhostLine
            className={NAME_GHOST[size]}
            inPulse
            look="loading"
            width={size === 'big' ? 'w-1/2' : 'w-3/4'}
          />
          <GhostLine className="h-5" inPulse look="loading" width="w-1/3" />
        </span>
      ) : null}
    </span>
  );
}
