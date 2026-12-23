import cn from '@/lib/cn';

import { BACKDROP, POSTER, TILE_STILL } from './layout';
import type { TilePicture } from './openMotion';

const BOX = {
  backdrop: cn(BACKDROP, 'origin-top-left bg-art-shade'),
  poster: cn(POSTER, 'origin-top-left bg-art-shade'),
} as const;

/**
 * The tile's own picture over the opened card's, from its file as loaded: it
 * stays until the card's has loaded, fades into it, and comes back over it on
 * the way to the tile. Decoded with the frame it is drawn in, or the card
 * would be empty for that one.
 */
export default function TileStill({
  isOver,
  picture: { kind, still },
}: Readonly<{ isOver: boolean; picture: TilePicture }>) {
  const className = cn(TILE_STILL, !isOver && 'opacity-0');
  const state = isOver ? 'over' : 'gone';
  return (
    <span className={className} data-tile-picture={state}>
      <span className={BOX[kind]} data-picture={kind}>
        {still ? (
          // biome-ignore lint/performance/noImgElement: the very file the tile has loaded, never another size
          <img
            alt=""
            className="absolute inset-0 size-full object-cover"
            decoding="sync"
            src={still}
          />
        ) : null}
      </span>
    </span>
  );
}
