import { TILE_INSET } from '../tile/tileInset';
import type { TitleLogoLook } from './TitleTreatment';

/**
 * How a show's logo (its TMDB title treatment, or its title written when it
 * has none) sits on its picture, everywhere: one of four variants, the logo
 * always on the bottom left, phones too.
 *
 * - **Tile**: the logo alone on a row tile; the meta line lives under the
 *   frame (More {genre}, New this week's lead at size L, the Premieres
 *   ticket).
 * - **Card**: the logo and a line or two under it (Where are they set?,
 *   Season in stills, What to binge's wall, Stats' Finished strip, First and last and Biggest
 *   night, a pass's last watched).
 * - **Feature**: a big card where the logo heads a stack of facts, a reason
 *   or buttons (the Countdown, What's on, the accordion slices, Discover's
 *   spotlight, the circle's pick, What to binge's opened picture).
 * - **Hero**: the logo is the heading (the show page at page size, Up next
 *   at card size).
 *
 * Within a variant the box, insets, fade, backdrop crop and written type
 * never differ. A place deviates only where its context needs it, through
 * the shared parts' override props (`TitleArtFoot`'s `inset`,
 * `TitleArtShade`'s `extra`), with a comment saying why. A plain module:
 * client islands and server placeholders read the same strings.
 */

export type TitleArtVariant = 'card' | 'feature' | 'hero' | 'tile';

/** The sizes a variant comes in; without one, the first */
type VariantSize = Readonly<{
  card: 'm' | 'pass';
  feature: 'm' | 'opened';
  hero: 'page' | 'card';
  tile: 'm' | 'l';
}>;

export type TitleArtKind = {
  [V in TitleArtVariant]: Readonly<{ size?: VariantSize[V]; variant: V }>;
}[TitleArtVariant];

/** `lines` wraps the words for a line limit inside a box that aligns them */
type TitleText = Readonly<{ lines?: string; text: string }>;

type TitleArtSpec = Readonly<{
  /** The backdrop's classes, where the place draws it */
  backdrop: string;
  foot: string;
  logo: TitleLogoLook;
  shade: ReadonlyArray<string>;
  text: TitleText;
}>;

const FIT = 'object-contain object-left-bottom';

/** One soft shadow under the logo or the written title (Tile, Card, Feature) */
const SHADOW = 'drop-shadow-[0_2px_12px_rgb(0_0_0/0.45)]';

const LOGO = `${FIT} ${SHADOW}`;

const WRITTEN = `line-clamp-2 text-balance wrap-break-word text-white ${SHADOW}`;

/** Every variant but the Hero crops the picture from 30% down: faces sit high */
const BACKDROP = 'object-cover object-[center_30%]';

/**
 * A pixel past the frame, so the frame's edge cuts through it while the tile
 * grows on hover
 */
const TILE_FADE =
  'absolute -inset-px bg-linear-to-t from-black/72 to-transparent to-62%';

/**
 * In the picture's colour (`--color-art-shade`), so what sits there reads on
 * any picture
 */
const FOOT_SHADE =
  'absolute inset-0 bg-linear-to-t from-art-shade/96 via-art-shade/60 via-45% to-art-shade/0 to-80% md:via-art-shade/72 md:via-42% md:to-78%';

/** The picture's colour from the left, under a stack that runs up the card */
const SIDE_FADE =
  'absolute inset-0 bg-linear-to-r from-art-shade/96 via-art-shade/70 via-45% to-art-shade/10 to-85%';

const SIDE_SHADE = `${SIDE_FADE} max-md:hidden`;

/** A foot's offsets come from the tile inset scale (`TILE_INSET`): Tile compact, Card and Tile L small, Feature big */
const TILE_FOOT = `absolute z-2 flex items-end ${TILE_INSET.compact.logo}`;

const SPECS = {
  card: {
    backdrop: BACKDROP,
    foot: `absolute z-2 flex flex-col items-start gap-3 ${TILE_INSET.small.logo}`,
    logo: {
      box: 'relative block h-11 w-45 max-w-full md:h-14 md:w-55',
      logo: LOGO,
      sizes: '(min-width: 768px) 220px, 180px',
    },
    shade: [FOOT_SHADE],
    text: { text: `${WRITTEN} text-title-2` },
  },
  /**
   * On a pass (an override): the Card's phone and md sizes as they are, but
   * by the pass's own width, 500, as a pass is as narrow beside its list on a
   * computer as on a phone. The phone's shade at every width, and in the
   * tile's flow, which grows with large text.
   */
  'card-pass': {
    backdrop: BACKDROP,
    foot: 'relative z-2 flex min-w-0 flex-col items-start gap-3 self-end p-4 @min-[500px]/pass:p-5',
    logo: {
      box: 'relative block h-11 w-45 max-w-full @min-[500px]/pass:h-14 @min-[500px]/pass:w-55',
      logo: LOGO,
      sizes: '220px',
    },
    shade: [
      'absolute inset-0 bg-linear-to-t from-art-shade/96 via-art-shade/60 via-45% to-art-shade/0 to-80%',
    ],
    text: {
      text: `${WRITTEN} text-[20px]/7 font-semibold @min-[500px]/pass:text-[24px]/8`,
    },
  },
  feature: {
    backdrop: BACKDROP,
    foot: `absolute z-2 flex flex-col items-start gap-4 ${TILE_INSET.big.logo}`,
    logo: {
      box: 'relative block h-12 w-50 max-w-full md:h-16 md:w-65',
      logo: LOGO,
      sizes: '(min-width: 768px) 260px, 200px',
    },
    shade: [SIDE_SHADE, FOOT_SHADE],
    text: { text: `${WRITTEN} font-display text-title-1` },
  },
  /**
   * The picture opened on What to binge's wall (an override): the plan's panel
   * lies under the logo over the whole width, so nothing runs up the left and
   * the shade is the foot's alone; in one column (below sm) everything shares
   * the card's middle, the logo and the written title too.
   */
  'feature-opened': {
    backdrop: '',
    foot: `absolute z-2 flex flex-col items-center gap-4 text-center sm:items-start sm:text-left ${TILE_INSET.big.logo}`,
    logo: {
      box: 'relative block h-12 w-50 max-w-full md:h-16 md:w-65',
      logo: `object-contain object-bottom sm:object-left-bottom ${SHADOW}`,
      sizes: '(min-width: 768px) 260px, 200px',
    },
    shade: [FOOT_SHADE],
    text: { text: `${WRITTEN} font-display text-title-1` },
  },
  /**
   * Up next: the profile's and Home's first card. Its picture, shades and
   * insets are the card's own; the written title fills the logo's 144px box
   * from md (three lines), two lines on a phone.
   */
  'hero-card': {
    backdrop: '',
    foot: '',
    logo: {
      box: 'relative block aspect-[360/110] w-55 md:aspect-auto md:h-36 md:w-[425px] md:max-w-full',
      logo: FIT,
      sizes: '(min-width: 768px) 425px, 220px',
    },
    shade: [],
    text: {
      lines: 'line-clamp-2 min-w-0 [overflow-wrap:anywhere] md:line-clamp-3',
      text: 'flex items-end font-display text-title-1 text-balance text-white md:h-36',
    },
  },
  /**
   * The show page's h1, on the page's own backdrop and shade. Its intrinsic
   * size is the box at 2×: the TMDB loader then shows it honours the width
   * (the API's w500 is what a 500px box loads at 1×), and srcset still
   * follows `sizes`.
   */
  'hero-page': {
    backdrop: '',
    foot: '',
    logo: {
      box: 'relative block h-20 w-[300px] md:h-40 md:w-[500px]',
      height: 320,
      logo: `absolute inset-0 size-full ${FIT}`,
      sizes: '(min-width: 768px) 500px, 300px',
      width: 1000,
    },
    shade: [],
    text: { text: 'max-w-[973px] font-display text-display' },
  },
  tile: {
    backdrop: BACKDROP,
    foot: TILE_FOOT,
    logo: {
      box: 'relative block h-10 w-40 max-w-full md:h-12 md:w-50',
      logo: LOGO,
      sizes: '(min-width: 768px) 200px, 160px',
    },
    shade: [TILE_FADE],
    text: { text: `${WRITTEN} text-title-3` },
  },
  /**
   * New this week's lead, as tall as the posters beside it. The logo never
   * passes 60% of its foot: a 300px logo would fill a narrow phone tile.
   */
  'tile-l': {
    backdrop: BACKDROP,
    foot: `absolute z-2 flex items-end ${TILE_INSET.small.logo}`,
    logo: {
      box: 'relative block h-14 w-[min(300px,60%)]',
      logo: LOGO,
      sizes: '300px',
    },
    shade: [TILE_FADE],
    text: { text: `${WRITTEN} text-title-2` },
  },
} as const satisfies Readonly<Record<string, TitleArtSpec>>;

export function titleArt(kind: TitleArtKind): TitleArtSpec {
  switch (kind.variant) {
    case 'card':
      return kind.size === 'pass' ? SPECS['card-pass'] : SPECS.card;
    case 'feature':
      return kind.size === 'opened' ? SPECS['feature-opened'] : SPECS.feature;
    case 'hero':
      return kind.size === 'card' ? SPECS['hero-card'] : SPECS['hero-page'];
    case 'tile':
      return kind.size === 'l' ? SPECS['tile-l'] : SPECS.tile;
  }
}

/**
 * A layer a place adds over its variant's shade (`TitleArtShade`'s `extra`),
 * where its words reach past the variant's fade; the place says which words:
 * - `top`: from the top, for words on the picture's top edge (What's on's
 *   channel and network wordmark)
 * - `stack`: on a phone, a deeper foot and a top, for a stack that fills a
 *   tall card (the Countdown's count, mid-card, and its label; What to
 *   binge's plan)
 * - `written`: a title written on a pass's tile, which reaches higher than a
 *   logo: a deeper foot, or from the left on a pass from 500 wide
 */
export const TITLE_ART_EXTRA = {
  stack:
    'absolute inset-0 bg-[linear-gradient(0deg,color-mix(in_srgb,var(--picture-shade,var(--art-shade))_97%,transparent)_0%,color-mix(in_srgb,var(--picture-shade,var(--art-shade))_82%,transparent)_50%,color-mix(in_srgb,var(--picture-shade,var(--art-shade))_25%,transparent)_82%),linear-gradient(180deg,color-mix(in_srgb,var(--picture-shade,var(--art-shade))_70%,transparent)_0%,transparent_22%)] md:hidden',
  top: 'absolute inset-0 bg-linear-to-b from-art-shade/70 to-art-shade/0 to-30%',
  written:
    'absolute inset-0 @max-[500px]/pass:bg-[linear-gradient(0deg,color-mix(in_srgb,var(--color-art-shade)_97%,transparent)_0%,color-mix(in_srgb,var(--color-art-shade)_82%,transparent)_50%,color-mix(in_srgb,var(--color-art-shade)_25%,transparent)_82%)] @min-[500px]/pass:bg-linear-to-r @min-[500px]/pass:from-art-shade/96 @min-[500px]/pass:via-art-shade/70 @min-[500px]/pass:via-45% @min-[500px]/pass:to-art-shade/10 @min-[500px]/pass:to-85%',
} as const;
