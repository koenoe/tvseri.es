import cn from '@/lib/cn';

import type { AppBrand } from './appNames';
import { APP_TILES } from './appTiles';

/** The tile's box (the placeholder draws the same); the rim edges a dark logo tile on the dark card */
export const APP_TILE_CLASS =
  'image-rim relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-[13px] shadow-[0_12px_24px_-12px_rgb(0_0_0/0.7)] md:size-15 md:rounded-16';

/**
 * `card`: a Connected apps card's tile. `row`: the extension page's row of
 * every service, smaller, its logos in the card's proportions (28 of 48px,
 * a wordmark 36 of 48px).
 */
type Size = 'card' | 'row';

const BOX: Readonly<Record<Size, string>> = {
  card: APP_TILE_CLASS,
  row: cn(APP_TILE_CLASS, 'size-10 rounded-[11px] md:size-11 md:rounded-12'),
};

const GLYPH: Readonly<
  Record<Size, Readonly<Record<'mark' | 'wordmark', string>>>
> = {
  card: { mark: 'size-7 md:size-9', wordmark: 'h-auto w-9 md:w-11' },
  row: {
    mark: 'size-[23.3px] md:size-[25.7px]',
    wordmark: 'h-auto w-[30px] md:w-[33px]',
  },
};

/**
 * `muted` (can't be connected here) greys and dims it; it is decoration, so
 * it has no contrast to keep.
 */
export default function AppTile({
  app,
  muted = false,
  size = 'card',
}: Readonly<{
  app: AppBrand;
  muted?: boolean;
  size?: Size;
}>) {
  const { Logo, tile } = APP_TILES[app];
  const tileClass = cn(
    BOX[size],
    tile.ground,
    muted && 'opacity-50 shadow-none grayscale',
  );
  const glyphClass = cn(GLYPH[size][tile.shape], tile.ink);
  return (
    <span className={tileClass}>
      <Logo className={glyphClass} />
    </span>
  );
}
