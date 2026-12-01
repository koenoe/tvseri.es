import Image from 'next/image';

import { clockGlyph, seasonGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import type { Glyph } from '@/components/ui/icon/types';
import MetaItem from '@/components/ui/meta/MetaItem';
import MetaRow from '@/components/ui/meta/MetaRow';
import NetworkWordmark from '@/components/ui/network/NetworkWordmark';
import { PICTURE_LAYER } from '@/components/ui/picture/pictureSurface';
import cn from '@/lib/cn';

import type { HubTileView } from '../../_data/hubTileModel';
import TileDeck, { type DeckSize } from './TileDeck';
import { type HubTileSize, tileCaption } from './tileStyles';

/** The fade from the foot, under the name */
const FADE =
  'absolute inset-0 bg-linear-to-t from-[rgb(18_22_23/0.9)] to-transparent to-65% md:to-60%';

const LINE_GLYPH = { clock: clockGlyph, layers: seasonGlyph } as const;

const SIZES: Readonly<Record<HubTileSize, string>> = {
  big: '(min-width: 768px) 592px, calc(100vw - 64px)',
  // Duration's long haul is the widest (344 at 1216); a phone's widest is 224
  compact: '(min-width: 768px) 344px, 224px',
  small: '(min-width: 768px) 296px, calc(50vw - 37px)',
};

const NAME: Readonly<Record<HubTileSize, string>> = {
  big: 'text-title-2 md:text-title-1',
  compact: 'line-clamp-2 text-body md:text-title-3',
  small: 'line-clamp-2 text-body md:text-title-2',
};

/**
 * The wordmark a little taller than the name's capitals (`1.3cap`: at cap
 * height a stacked logo was too small to read): 30px on the big tile, 23 on
 * the others; a compact tile's name is smaller, so its wordmark keeps 23
 */
const WORDMARK: Readonly<Record<HubTileSize, string>> = {
  big: 'h-[1.3cap]',
  compact: 'h-[1.3cap] md:h-5.75',
  small: 'h-[1.3cap]',
};

/** The wordmark's tallest box (the big tile's, 30px) at 2× */
const WORDMARK_HEIGHT_2X = 60;

/**
 * A network's wordmark in the name's place: white, its bottom on the name's
 * baseline, as wide as its ratio allows within the tile
 */
function TileWordmark({
  loading,
  name,
  size,
  wordmark,
}: Readonly<{
  loading: 'eager' | 'lazy';
  name: string;
  size: HubTileSize;
  wordmark: NonNullable<HubTileView['wordmark']>;
}>) {
  const height = WORDMARK_HEIGHT_2X;
  const width = Math.round(height * wordmark.ratio);
  // the box at 1×: 30px tall on the big tile, 23 on the others (desktop)
  const sizes = `${Math.round((size === 'big' ? 30 : 23) * wordmark.ratio)}px`;
  const className = cn(
    'inline-block w-auto max-w-full align-baseline [--chip-pad:2px]',
    WORDMARK[size],
  );
  return (
    <NetworkWordmark
      alt={name}
      className={className}
      height={height}
      loading={loading}
      silhouette={wordmark.silhouette}
      sizes={sizes}
      src={wordmark.src}
      width={width}
    />
  );
}

/**
 * What a hub tile shows: its backdrop dimmed under a dark fade, a fanned
 * deck of three posters, or a calm icon; the name and one meta line at the
 * bottom (a network's white wordmark in the name's place where it has one);
 * a 1px ring that turns 2px white on hover. Hover lifts the dimming and
 * grows the picture 2% (opacity and transform only).
 */
export default function HubTileBody({
  calmGlyph,
  deck = 'regular',
  loading,
  size,
  tile,
}: Readonly<{
  calmGlyph: Glyph;
  /** Network's shorter tiles take the shorter fan */
  deck?: DeckSize;
  loading: 'eager' | 'lazy';
  size: HubTileSize;
  tile: HubTileView;
}>) {
  const { look } = tile;
  const position =
    look.kind === 'backdrop' ? { objectPosition: look.position } : undefined;
  const nameClass = cn('font-semibold', NAME[size]);
  const captionClass = tileCaption(size);
  return (
    <>
      {look.kind === 'backdrop' && look.image ? (
        // the backdrop, its veil and the fade: one layer, clipped once by
        // the tile's corners
        <span aria-hidden className={PICTURE_LAYER}>
          <Image
            alt=""
            className="object-cover saturate-80 transition-[scale,filter] duration-[600ms,200ms] ease-[cubic-bezier(0.2,0.8,0.2,1)] group-hover/tile:scale-102 group-hover/tile:saturate-95"
            fill
            loading={loading}
            sizes={SIZES[size]}
            src={look.image}
            style={position}
          />
          {/* brightness .55 → .8 on hover, as a fading veil; saturate .8 → .95 and the zoom are the image's own (filter and veil .2s, zoom .6s; Tailwind's `scale-*` sets `scale`, not `transform`) */}
          <span className="absolute inset-0 bg-black/45 transition-opacity duration-200 group-hover/tile:opacity-44" />
          <span className={FADE} />
        </span>
      ) : (
        <>
          {look.kind === 'deck' ? (
            <TileDeck loading={loading} posters={look.posters} size={deck} />
          ) : null}
          {look.kind === 'calm' ? (
            <Icon
              className="absolute top-5 left-5 text-white/60 max-md:hidden"
              glyph={calmGlyph}
              size={24}
              // 24px at stroke 2 draws a whole 2px line; 22px at 2 drew 1.83px, blurred
              strokeWidth={2}
            />
          ) : null}
          <span aria-hidden className={FADE} />
        </>
      )}
      <span className={captionClass}>
        <span className={nameClass}>
          {tile.wordmark ? (
            <TileWordmark
              loading={loading}
              name={tile.name}
              size={size}
              wordmark={tile.wordmark}
            />
          ) : (
            tile.name
          )}
        </span>
        <MetaRow className="gap-3 text-caption max-md:[&_svg]:hidden">
          <MetaItem icon={LINE_GLYPH[tile.lineGlyph]} iconSize={12} shrink>
            {tile.line}
          </MetaItem>
        </MetaRow>
      </span>
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-[inherit] shadow-image-rim group-hover/tile:shadow-[inset_0_0_0_2px_rgb(255_255_255/0.5)]"
        data-hairline
      />
    </>
  );
}
