/**
 * A monochrome logo (HBO, Apple TV) is drawn white on a white wash; only a
 * coloured logo (Netflix red) gives the wash its colour.
 */

import { channelsToHex, hexChannels } from '@tvseri.es/utils';

type Brand = Readonly<{
  /** the logo's colour, six-digit hex; none for a monochrome logo */
  colour?: string;
  /** the page's ground, when the network has its own */
  ground?: string;
  /** the wash's strength at its centre (white .08, a colour .30) */
  strength?: number;
}>;

/**
 * Networks whose TMDB logo is in colour, and the grounds they sit on.
 * Every other network has a monochrome logo, made white.
 */
const BRANDS: Readonly<Record<string, Brand>> = {
  'apple-tv': { ground: '#121214', strength: 0.07 },
  crunchyroll: { colour: '#f47521' },
  hbo: { ground: '#0e0e10' },
  hulu: { colour: '#1ce783' },
  netflix: { colour: '#e50914', ground: '#110c0d' },
  nickelodeon: { colour: '#ff6600' },
  'paramount-plus': { colour: '#0064ff' },
};

/** The ground of a network without its own (HBO's) */
export const DEFAULT_GROUND = '#0e0e10';

const WHITE = '#ffffff';
const WHITE_STRENGTH = 0.08;
const COLOUR_STRENGTH = 0.3;
/** How much of a logo's colour tints the ground of a network without its own */
const GROUND_TINT = 0.04;

export type NetworkLook = Readonly<{
  ground: string;
  /** the logo is drawn in its own colours (else white) */
  keepLogo: boolean;
  /** CSS backgrounds: desktop and phone */
  wash: Readonly<{ desktop: string; phone: string }>;
}>;

/** `base` with `amount` (0 to 1) of `colour` mixed in, six-digit hex */
export function mixHex(base: string, colour: string, amount: number): string {
  const [r, g, b] = hexChannels(base);
  const [toR, toG, toB] = hexChannels(colour);
  return channelsToHex([
    r + (toR - r) * amount,
    g + (toG - g) * amount,
    b + (toB - b) * amount,
  ]);
}

const strengthText = (value: number) =>
  String(Number(value.toFixed(2))).replace(/^0\./, '.');

/** An ellipse `width` × `height` px, centred `x` percent across the top */
type WashEllipse = Readonly<{ height: number; width: number; x: number }>;

/**
 * The wash behind a network's hero: one radial gradient in `colour`,
 * `strength` opaque at its centre on the page's top edge and gone `fade`
 * percent of the way out; desktop's ellipse and a phone's smaller one
 */
export type NetworkWash = Readonly<{
  colour: string;
  desktop: WashEllipse;
  fade: number;
  phone: WashEllipse;
  strength: number;
}>;

/** `radial-gradient(1200px 820px at 8% 0%,rgba(255,255,255,.08),rgba(255,255,255,0) 72%)` */
function radialWash(wash: NetworkWash, ellipse: WashEllipse): string {
  const rgb = hexChannels(wash.colour).join(',');
  return `radial-gradient(${ellipse.width}px ${ellipse.height}px at ${ellipse.x}% 0%,rgba(${rgb},${strengthText(wash.strength)}),rgba(${rgb},0) ${wash.fade}%)`;
}

/**
 * The wash of `/network/{slug}`. Desktop's is 1200 × 820 (a colour's
 * 1300 × 900) from 8% across the top; the phone's 420 × 360 from 10%.
 */
export function networkWash(slug: string): NetworkWash {
  const brand = BRANDS[slug] ?? {};
  return {
    colour: brand.colour ?? WHITE,
    desktop: brand.colour
      ? { height: 900, width: 1300, x: 8 }
      : { height: 820, width: 1200, x: 8 },
    fade: 72,
    phone: { height: 360, width: 420, x: 10 },
    strength:
      brand.strength ?? (brand.colour ? COLOUR_STRENGTH : WHITE_STRENGTH),
  };
}

/** The look of `/network/{slug}` */
export function networkLook(slug: string): NetworkLook {
  const brand = BRANDS[slug] ?? {};
  const ground =
    brand.ground ??
    (brand.colour
      ? mixHex(DEFAULT_GROUND, brand.colour, GROUND_TINT)
      : DEFAULT_GROUND);
  const wash = networkWash(slug);
  return {
    ground,
    keepLogo: Boolean(brand.colour),
    wash: {
      desktop: radialWash(wash, wash.desktop),
      phone: radialWash(wash, wash.phone),
    },
  };
}
