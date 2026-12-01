import { GHOST_LOOK, GhostLine } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';

import { type HubTileSize, tileCaption } from './tileStyles';

const NAME_GHOST: Readonly<Record<HubTileSize, string>> = {
  big: 'h-7 md:h-10',
  compact: 'h-7 md:h-6',
  small: 'h-7 md:h-8',
};

/**
 * A hub tile while it loads: its box at the size its place gives it
 * (`className`), its name and line as bars where `HubTileBody` puts them. A
 * failed section settles it under its card (`SectionError`).
 */
export default function TileGhost({
  className,
  size,
}: Readonly<{
  className?: string;
  size: HubTileSize;
}>) {
  const slotClass = cn(
    'relative block rounded-12 md:rounded-14',
    GHOST_LOOK.loading,
    className,
  );
  const captionClass = tileCaption(size);
  return (
    <span aria-hidden className={slotClass}>
      <span className={captionClass}>
        <GhostLine
          className={NAME_GHOST[size]}
          inPulse
          look="loading"
          width={size === 'big' ? 'w-1/2' : 'w-3/4'}
        />
        <GhostLine className="h-5" inPulse look="loading" width="w-1/3" />
      </span>
    </span>
  );
}
