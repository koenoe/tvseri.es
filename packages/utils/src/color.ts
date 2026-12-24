import { isHexColor } from '@tvseri.es/schemas';

/** A colour's red, green and blue channels, 0–255 */
export type Rgb = readonly [number, number, number];

/**
 * `#1c2223` → `[28, 34, 35]`. Expects a six-digit hex: validate a colour
 * from outside first (`toPageColor`).
 */
export function hexChannels(hex: string): Rgb {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

/** `[28, 34, 35]` → `#1c2223`; each channel is rounded */
export function channelsToHex(rgb: Rgb): string {
  return `#${rgb.map((value) => Math.round(value).toString(16).padStart(2, '0')).join('')}`;
}

/** `#121813` at 0.5 → `rgb(18 24 19 / 0.5)` */
export function hexWithAlpha(hex: string, alpha: number): string {
  const [r, g, b] = hexChannels(hex);
  return `rgb(${r} ${g} ${b} / ${alpha})`;
}

/**
 * The colour the API serves when it knows none: a show's `backdropColor`
 * before detection or on a list item, a watch provider without a predefined
 * or detected colour. Readers treat it as "unknown", not as black.
 */
export const UNKNOWN_COLOR = '#000000';

/** A colour to use: a six-digit hex that isn't the unknown black */
export const isKnownColor = (
  colour: string | null | undefined,
): colour is string =>
  isHexColor(colour) && colour.toLowerCase() !== UNKNOWN_COLOR;

/**
 * A known colour in lower case, or `''` for none: for answers whose colour
 * is a string, never null (the native apps' contract)
 */
export const knownColorOrEmpty = (colour: string | null | undefined): string =>
  isKnownColor(colour) ? colour.toLowerCase() : '';

/** One sRGB channel (0–255) as linear light (IEC 61966-2-1) */
const linear = (channel: number) => {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
};

/** WCAG relative luminance, 0 (black) to 1 (white) */
export const relativeLuminance = ([r, g, b]: Rgb): number =>
  0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);

/**
 * How vivid a colour is to the eye, whatever its hue or lightness: its OKLCH
 * chroma, 0 for a grey, about 0.32 for sRGB's most vivid
 */
export const chroma = (rgb: Rgb): number => {
  const [r, g, b] = rgb.map(linear) as [number, number, number];
  // Linear sRGB to OKLab (Björn Ottosson's matrices), without its lightness
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return Math.hypot(
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  );
};

/** WCAG contrast ratio of two colours, 1 to 21, in either order */
export function contrastRatio(a: Rgb, b: Rgb): number {
  const [la, lb] = [relativeLuminance(a), relativeLuminance(b)];
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
