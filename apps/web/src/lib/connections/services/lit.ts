/**
 * A pass's lit corner (`passes-spec` §1.1): the strongest brand glow its
 * ground can take while every line on it keeps 4.5:1 (WCAG AA). Worked out
 * here once for every client, never in CSS or Swift: the web and the app
 * draw `lit` and `lit2` as they come.
 *
 * - `lit`, the top-left corner, under the status line and overlines: white
 *   at 70%, one step below the lowest token there (white/80), so the
 *   anti-aliased glyph edges keep the ratio too. Over the ground's top,
 *   lifted by 7% white, at most 46%.
 * - `lit2`, the bottom-right glow, under the week's day letters (white/60),
 *   over the plain ground, at most 16%.
 */

type Rgb = readonly [number, number, number];

const WHITE: Rgb = [255, 255, 255];
const TARGET = 4.5;
const STEP = 5;

const rgbOf = (hex: string): Rgb => [
  Number.parseInt(hex.slice(1, 3), 16),
  Number.parseInt(hex.slice(3, 5), 16),
  Number.parseInt(hex.slice(5, 7), 16),
];

const linear = (channel: number) => {
  const c = channel / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

const luminance = ([r, g, b]: Rgb) =>
  0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] * (1 - t) + b[0] * t,
  a[1] * (1 - t) + b[1] * t,
  a[2] * (1 - t) + b[2] * t,
];

/** White at `alpha` over `ground`, against that ground */
const whiteOn = (ground: Rgb, alpha: number) => {
  const text = luminance(mix(ground, WHITE, alpha));
  const back = luminance(ground);
  return (Math.max(text, back) + 0.05) / (Math.min(text, back) + 0.05);
};

/** The largest mix of `brand` into `base`, in steps of 0.5%, that keeps white at `alpha` at 4.5:1 */
const cap = (base: Rgb, brand: Rgb, alpha: number, most: number) => {
  // thousandths, so the steps don't drift
  let m = most * 1000;
  while (m > 0 && whiteOn(mix(base, brand, m / 1000), alpha) < TARGET) {
    m -= STEP;
  }
  return Math.max(0, m) / 1000;
};

export type PassLit = Readonly<{ lit: number; lit2: number }>;

const cache = new Map<string, PassLit>();

/** The lit corner's cap and the second glow's, as fractions, for a brand on its ground */
export function litOf(brand: string, ground: string): PassLit {
  const key = `${brand}${ground}`;
  const known = cache.get(key);
  if (known) {
    return known;
  }
  const b = rgbOf(brand);
  const g = rgbOf(ground);
  const lit = {
    lit: cap(mix(g, WHITE, 0.07), b, 0.7, 0.46),
    lit2: cap(g, b, 0.6, 0.16),
  };
  cache.set(key, lit);
  return lit;
}

/** A brand's colours with its pass's glows, as a client draws the pass */
export const passColours = <
  T extends Readonly<{ brand: string; ground: string }>,
>(
  colours: T,
): T & PassLit => ({ ...colours, ...litOf(colours.brand, colours.ground) });
