import { GHOST_FILL, GhostLine } from '@/components/ui/row/RowGhosts';
import CaptionGhost from '@/components/ui/tile/caption/CaptionGhost';
import { POSTER_TILE } from '@/components/ui/tile/PosterTile';
import cn from '@/lib/cn';

import { GO_DEEPER_CARD } from './GoDeeperCard';

const POSTER_GHOST = cn('block aspect-2/3 rounded-(--tile-radius)', GHOST_FILL);

/** A Go deeper card's poster and, from xl, its caption (`PosterCaption`'s lines) */
function CardPosterGhost() {
  return (
    <span className={POSTER_TILE}>
      <span className={POSTER_GHOST} />
      <span className="max-xl:hidden">
        <CaptionGhost fill={GHOST_FILL} />
      </span>
    </span>
  );
}

const CTA_GHOST = cn('h-9 w-40 self-start rounded-full xl:hidden', GHOST_FILL);

const LAST_POSTER_GHOST = cn('aspect-2/3 rounded-10 max-xl:hidden', GHOST_FILL);

const ACTION_GHOST = cn(
  'absolute right-4 bottom-4 size-9 rounded-full',
  GHOST_FILL,
);

const GHOST_CARD = cn('h-full', GO_DEEPER_CARD);

/**
 * A Go deeper card while it loads (`GoDeeperCard`): its frame, the from and
 * to lines (desktop: the left column with its arrow), three posters with
 * their lines and the "All" tile, the phone's button; ghosts in the text's
 * line boxes. Inside a pulsing row: the shapes don't pulse on their own.
 */
export function GoDeeperCardGhost() {
  return (
    <span className={GHOST_CARD}>
      <span className="flex items-end justify-between gap-3 xl:hidden">
        <span className="flex w-1/2 flex-col gap-1.5">
          <GhostLine className="h-5" inPulse look="loading" width="w-2/3" />
          <GhostLine className="h-6" inPulse look="loading" width="w-full" />
        </span>
        <span className="flex w-1/2 flex-col gap-1.5 border-l-2 border-white/10 pl-3">
          <GhostLine className="h-5" inPulse look="loading" width="w-1/2" />
          <GhostLine className="h-7" inPulse look="loading" width="w-3/4" />
        </span>
      </span>
      <span className="relative -m-3 flex flex-col gap-6 p-4 pb-16 max-xl:hidden">
        <span className="flex flex-col gap-3">
          <GhostLine className="h-5" inPulse look="loading" width="w-24" />
          <GhostLine className="h-6" inPulse look="loading" width="w-40" />
          {/* the why's two lines (`GoDeeperCard` holds it at two) */}
          <span className="flex flex-col">
            <GhostLine className="h-6" inPulse look="loading" width="w-full" />
            <GhostLine className="h-6" inPulse look="loading" width="w-2/3" />
          </span>
        </span>
        <span className="flex flex-col gap-3 border-l-2 border-white/10 pl-4">
          <GhostLine className="h-5" inPulse look="loading" width="w-16" />
          <GhostLine className="h-6" inPulse look="loading" width="w-32" />
          <GhostLine className="h-5" inPulse look="loading" width="w-20" />
        </span>
        <span className={ACTION_GHOST} />
      </span>
      <span className="grid grid-cols-3 gap-2.5 [--tile-radius:8px] xl:grid-cols-4 xl:gap-5 xl:[--tile-radius:10px]">
        <CardPosterGhost />
        <CardPosterGhost />
        <CardPosterGhost />
        <span className={LAST_POSTER_GHOST} />
      </span>
      <span className={CTA_GHOST} />
    </span>
  );
}
