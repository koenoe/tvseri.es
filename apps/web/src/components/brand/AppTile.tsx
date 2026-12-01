import cn from '@/lib/cn';

import type { AppBrand } from './appNames';
import { APP_TILES } from './appTiles';

/**
 * The tile's box (the placeholder draws the same): 44px from `md`. Below
 * `md` it fills its column, up to 40px, so the extension page's row of every
 * service stays one line on a narrow phone (`ServiceLogos`): its corner and
 * logo are shares of its width. The rim edges a dark logo tile on the dark
 * list.
 */
export const APP_TILE_CLASS =
  'image-rim relative flex aspect-square w-full max-w-10 shrink-0 items-center justify-center overflow-hidden rounded-[27.5%] shadow-[0_12px_24px_-12px_rgb(0_0_0/0.7)] md:size-11 md:max-w-none md:rounded-12';

/**
 * A logo's share of the tile: 23.3 and 30 of 40px, 25.7 and 33 of 44px;
 * every mark is as wide as tall or wider, so its width sizes it
 */
const GLYPH: Readonly<Record<'mark' | 'wordmark', string>> = {
  mark: 'h-auto w-[58.3%]',
  wordmark: 'h-auto w-3/4',
};

/**
 * An app's tile: a Connected apps row's, and the extension page's row of
 * every service. `muted` (can't be connected here) greys and dims it; it is
 * decoration, so it has no contrast to keep.
 */
export default function AppTile({
  app,
  muted = false,
}: Readonly<{ app: AppBrand; muted?: boolean }>) {
  const { Logo, tile } = APP_TILES[app];
  const tileClass = cn(
    APP_TILE_CLASS,
    tile.ground,
    muted && 'opacity-50 shadow-none grayscale',
  );
  const glyphClass = cn(GLYPH[tile.shape], tile.ink);
  return (
    <span className={tileClass}>
      <Logo className={glyphClass} />
    </span>
  );
}
