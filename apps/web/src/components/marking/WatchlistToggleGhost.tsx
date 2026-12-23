import type { ButtonSize } from '@/components/ui/button/buttonStyles';
import { ButtonFace } from '@/components/ui/ghost/ghosts';
import { plusGlyph } from '@/components/ui/icon/glyphs';
import cn from '@/lib/cn';
import { WATCHLIST } from '@/lib/marking/faceWords';

import { ROW } from './markControlStyles';
import ToggleSizers from './ToggleSizers';

/**
 * Its block pulses it (`PULSE`), or `className` does where the ghost is alone.
 */
export default function WatchlistToggleGhost({
  className,
  size = 'sm',
}: Readonly<{ className?: string; size?: ButtonSize }>) {
  const row = cn(ROW, className);
  return (
    <span className={row}>
      <ToggleSizers size={size} />
      <ButtonFace className="w-full" icon={plusGlyph} size={size}>
        {WATCHLIST}
      </ButtonFace>
    </span>
  );
}
