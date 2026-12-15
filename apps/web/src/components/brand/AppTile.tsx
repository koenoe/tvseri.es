import cn from '@/lib/cn';

import type { AppBrand } from './appNames';
import { APP_TILES } from './appTiles';

/** The tile's box (the placeholder draws the same); the rim edges a dark logo tile on the dark card */
export const APP_TILE_CLASS =
  'image-rim relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-[13px] shadow-[0_12px_24px_-12px_rgb(0_0_0/0.7)] md:size-15 md:rounded-16';

/**
 * `card`: a Connected apps card's tile. `row`: the extension page's row of
 * every service, smaller, its logos in the card's proportions (28 of 48px,
 * a wordmark 36 of 48px). Below `md` a row tile fills its column, up to
 * 40px, so the row stays one line on a narrow phone (`ServiceLogos`): its
 * corner and logo are shares of its width.
 */
type Size = 'card' | 'row';

const BOX: Readonly<Record<Size, string>> = {
  card: APP_TILE_CLASS,
  row: cn(
    APP_TILE_CLASS,
    'aspect-square size-auto w-full max-w-10 rounded-[27.5%] md:size-11 md:max-w-none md:rounded-12',
  ),
};

const GLYPH: Readonly<
  Record<Size, Readonly<Record<'mark' | 'wordmark', string>>>
> = {
  card: { mark: 'size-7 md:size-9', wordmark: 'h-auto w-9 md:w-11' },
  // 23.3 and 30 of 40px, 25.7 and 33 of 44px; every mark is as wide as tall
  // or wider, so its width sizes it as the square box did
  row: { mark: 'h-auto w-[58.3%]', wordmark: 'h-auto w-3/4' },
};

/**
 * `muted` (can't be connected here) greys and dims it; it is decoration, so
 * it has no contrast to keep.
 */
export default function AppTile({
  app,
  mark,
  muted = false,
  size = 'card',
}: Readonly<{
  app: AppBrand;
  /**
   * The mark as a lazy image at this URL instead of inline SVG: for a tile
   * that may be hidden, whose mark then never loads
   */
  mark?: string;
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
      {mark ? (
        // biome-ignore lint/performance/noImgElement: a static SVG, no sizes to pick from
        <img
          alt=""
          className={glyphClass}
          decoding="async"
          loading="lazy"
          src={mark}
        />
      ) : (
        <Logo className={glyphClass} />
      )}
    </span>
  );
}
