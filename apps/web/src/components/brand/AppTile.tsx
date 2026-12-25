import type { AppBrand } from '@tvseri.es/utils';
import cn from '@/lib/cn';
import { APP_TILES } from './appTiles';

/** The tile's box (the placeholder draws the same); the rim edges a dark logo tile on the dark card */
const APP_TILE_CLASS =
  'image-rim relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-[13px] shadow-[0_12px_24px_-12px_rgb(0_0_0/0.7)] md:size-15 md:rounded-16';

/**
 * `card`: a Connected apps card's tile. `row`: the extension page's row of
 * every service, smaller, its logos in the card's proportions (28 of 48px,
 * a wordmark 36 of 48px). Below `md` a row tile fills its column, up to
 * 40px, so the row stays one line on a narrow phone (`ServiceLogos`): its
 * corner and logo are shares of its width. `strip`: Home's first-sync
 * strip, 36px at every width, its logo in the card's proportions.
 * `logos`: the computer card's overlapping row, 32px at every width.
 */
type Size = 'card' | 'logos' | 'pass' | 'row' | 'strip';

const BOX: Readonly<Record<Size, string>> = {
  card: APP_TILE_CLASS,
  logos: cn(APP_TILE_CLASS, 'size-8 rounded-8 md:size-8 md:rounded-8'),
  // a pass's head, 44 at every width (`passes-spec` §1.1)
  pass: cn(APP_TILE_CLASS, 'size-11 rounded-12 md:size-11 md:rounded-12'),
  row: cn(
    APP_TILE_CLASS,
    'aspect-square size-auto w-full max-w-10 rounded-[27.5%] md:size-11 md:max-w-none md:rounded-12',
  ),
  strip: cn(APP_TILE_CLASS, 'size-9 rounded-10 md:size-9 md:rounded-10'),
};

const GLYPH: Readonly<
  Record<Size, Readonly<Record<'mark' | 'wordmark', string>>>
> = {
  card: { mark: 'size-7 md:size-9', wordmark: 'h-auto w-9 md:w-11' },
  // 19 and 24 of 32px
  logos: { mark: 'size-[19px]', wordmark: 'h-auto w-6' },
  // 26 and 34 of 44px
  pass: { mark: 'size-6.5', wordmark: 'h-auto w-8.5' },
  // 23.3 and 30 of 40px, 25.7 and 33 of 44px; every mark is as wide as tall
  // or wider, so its width sizes it as the square box did
  row: { mark: 'h-auto w-[58.3%]', wordmark: 'h-auto w-3/4' },
  // 21 and 27 of 36px
  strip: { mark: 'size-[21px]', wordmark: 'h-auto w-[27px]' },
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
