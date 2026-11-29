import type { Rgb } from '@tvseri.es/utils';
import type { CSSProperties } from 'react';

import tmdbImageLoader from '@/lib/tmdbImageLoader';

import hexToRgb from './hexToRgb';

/**
 * The hero shade (G1, "Ambient"), for every hero whose artwork sits under the
 * header: Home's spotlight and the show page (its desktop backdrop and its
 * phone band). Instead of washing the art with colour, the sharp art
 * dissolves (`mask`) into a blurred, dimmed copy of itself (the ambient,
 * `HeroArt`), and that glow runs `reach` past the hero before it fades into
 * the colour (`fade`). On top, `tint`: the header's own (the colour at half
 * brightness, so the menu reads on bright art) and, on desktop, one from the
 * left behind the text. The colour is the API's page colour (readable under
 * white text), a six-digit hex; anything else shades in the ground.
 */
export type HeroKind = 'spotlight' | 'show';

type Device = 'desktop' | 'phone';

type Layers = Readonly<{
  /** over the ambient: clear at the hero's foot −120px, the colour at its own foot */
  fade: string;
  /** the sharp art's mask over the hero's height */
  mask: string;
  /** how far the ambient runs past the hero's foot */
  reach: string;
  /** over everything: the header tint, then the text's */
  tint: string;
}>;

/** The colour at half brightness: each channel halved */
export function halfBrightness(color: string): Rgb {
  const [r, g, b] = hexToRgb(color);
  return [Math.round(r / 2), Math.round(g / 2), Math.round(b / 2)];
}

const rgba = (rgb: Rgb) => (alpha: number) => `rgba(${rgb.join(',')},${alpha})`;

const maskColour = (alpha: number) => {
  if (alpha === 1) {
    return '#000';
  }
  return alpha === 0 ? 'transparent' : `rgba(0,0,0,${alpha})`;
};

/** Mask stops `[alpha, at %]`: opaque to the fold, then thinning out */
const mask = (stops: ReadonlyArray<readonly [number, number]>) =>
  `linear-gradient(180deg, ${stops.map(([alpha, at]) => `${maskColour(alpha)} ${at}%`).join(', ')})`;

/** Tint stops `[alpha, at %]` in the colour, along `angle` */
const tint = (
  at: (alpha: number) => string,
  angle: number,
  stops: ReadonlyArray<readonly [number, number]>,
) =>
  `linear-gradient(${angle}deg, ${stops.map(([alpha, stop]) => `${at(alpha)} ${stop}%`).join(', ')})`;

const RECIPE = {
  show: {
    desktop: {
      // the glow ends at the backdrop's foot: its foot tint is the colour there
      foot: [
        [1, 0],
        [0.5, 18],
        [0, 40],
      ],
      header: 150,
      mask: [
        [1, 0],
        [1, 48],
        [0.55, 72],
        [0, 96],
      ],
      reach: 0,
      side: [
        [0.78, 0],
        [0.6, 22],
        [0.3, 44],
        [0, 66],
      ],
    },
    phone: {
      header: 130,
      mask: [
        [1, 0],
        [1, 42],
        [0.5, 64],
        [0, 90],
      ],
      reach: 200,
    },
  },
  spotlight: {
    desktop: {
      header: 150,
      mask: [
        [1, 0],
        [1, 50],
        [0.6, 70],
        [0, 94],
      ],
      reach: 260,
      side: [
        [0.55, 0],
        [0.3, 28],
        [0, 55],
      ],
    },
    phone: {
      header: 130,
      mask: [
        [1, 0],
        [1, 46],
        [0.55, 68],
        [0, 92],
      ],
      reach: 220,
    },
  },
} as const satisfies Record<
  HeroKind,
  Record<
    Device,
    Readonly<{
      foot?: ReadonlyArray<readonly [number, number]>;
      header: number;
      mask: ReadonlyArray<readonly [number, number]>;
      reach: number;
      side?: ReadonlyArray<readonly [number, number]>;
    }>
  >
>;

/** One width's layers, as CSS values */
export function heroShadeLayers(
  color: string,
  kind: HeroKind,
  device: Device,
): Layers {
  const recipe: (typeof RECIPE)[HeroKind][Device] = RECIPE[kind][device];
  const c = rgba(hexToRgb(color));
  const hc = rgba(halfBrightness(color));
  const { reach } = recipe;
  const header = `linear-gradient(180deg, ${hc(0.5)} 0px, ${hc(0.3)} 56px, ${hc(0)} ${recipe.header}px)`;
  const foot = 'foot' in recipe ? [tint(c, 0, recipe.foot)] : [];
  const side = 'side' in recipe ? [tint(c, 90, recipe.side)] : [];
  // in the ambient's box (hero + reach): clear at hero −120, c/.55 at hero +80
  const fade =
    reach > 0
      ? `linear-gradient(180deg, ${c(0)} calc(100% - ${reach + 120}px), ${c(0.55)} calc(100% - ${reach - 80}px), ${c(1)} 100%)`
      : 'none';
  return {
    fade,
    mask: mask(recipe.mask),
    reach: `${reach}px`,
    tint: [header, ...foot, ...side].join(', '),
  };
}

/**
 * Both widths' layers as custom properties, for `HeroArt`'s classes: the
 * phone's plain, the desktop's (from `md`) with `-md`. Masks and the fade
 * differ per width on one element, which an inline style alone can't do.
 */
export function heroShade(color: string, kind: HeroKind): CSSProperties {
  const phone = heroShadeLayers(color, kind, 'phone');
  const desktop = heroShadeLayers(color, kind, 'desktop');
  const vars: Readonly<Record<`--${string}`, string>> = {
    '--hero-fade': phone.fade,
    '--hero-fade-md': desktop.fade,
    '--hero-mask': phone.mask,
    '--hero-mask-md': desktop.mask,
    '--hero-reach': phone.reach,
    '--hero-reach-md': desktop.reach,
    '--hero-tint': phone.tint,
    '--hero-tint-md': desktop.tint,
  };
  return vars as CSSProperties;
}

/**
 * The ambient's file: TMDB's 300px backdrop (~9 KB) through the TMDB loader.
 * Blurred by 60px and scaled up, it looks the same as the full file, costs a
 * twentieth of it and blurs a tiny bitmap. Anything not from TMDB as it is.
 */
export function ambientSource(src: string): string {
  return tmdbImageLoader({ src, width: 300 });
}
