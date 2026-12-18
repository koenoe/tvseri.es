import type { AppBrandColours } from '@tvseri.es/schemas';

/**
 * A pass's colours for CSS: its brand, its ground and its lights (`litOf`),
 * and what stands behind and under it once opened
 */
export type PassVars = Readonly<
  Record<
    | '--pass-bar'
    | '--pass-block'
    | '--pass-block-rim'
    | '--pass-brand'
    | '--pass-glow'
    | '--pass-ground'
    | '--pass-halo'
    | '--pass-halo-edge'
    | '--pass-lit'
    | '--pass-lit2'
    | '--pass-opened'
    | '--pass-wash'
    | '--pass-wash-end',
    string
  >
>;

/** Thousandths, so a half step (21.5%) stays one */
const percent = (mix: number) => `${Math.round(mix * 1000) / 10}%`;

/** A colour at `mix` of itself, see-through for the rest */
const see = (colour: string, mix: number) =>
  `color-mix(in srgb, ${colour} ${percent(mix)}, transparent)`;

/** Plex's own light, over the others (`passColours`); nothing for the rest */
const glowOf = (glow: AppBrandColours['glow']) =>
  glow === null
    ? 'linear-gradient(transparent, transparent)'
    : `radial-gradient(${glow.width}px ${glow.height}px at 0% 0%, ${glow.stops
        .map(
          ({ at, colour, opacity }) => `${see(colour, opacity)} ${percent(at)}`,
        )
        .join(', ')})`;

/**
 * The pass's colours as the custom properties its ground reads
 * (`passes-spec` §1.1), set by the server: a client file never imports the
 * services' colours or `lit.ts` to draw them.
 */
export const passVars = ({
  brand,
  glow,
  ground,
  lit,
  lit2,
  opened,
}: Readonly<
  Pick<AppBrandColours, 'brand' | 'glow' | 'ground' | 'lit' | 'lit2' | 'opened'>
>): PassVars => ({
  // What the bar fades to: the ground with both its lights where blocks pass
  '--pass-bar': `color-mix(in srgb, ${opened.ground}, ${brand} ${percent(opened.wash[0] * 1.5)})`,
  '--pass-block': see(opened.block.colour, opened.block.fill),
  '--pass-block-rim': see(opened.block.colour, opened.block.rim),
  '--pass-brand': brand,
  '--pass-glow': glowOf(glow),
  '--pass-ground': ground,
  '--pass-halo': percent(opened.halo[0]),
  '--pass-halo-edge': percent(opened.halo[1]),
  '--pass-lit': percent(lit),
  '--pass-lit2': percent(lit2),
  '--pass-opened': opened.ground,
  '--pass-wash': percent(opened.wash[0]),
  '--pass-wash-end': percent(opened.wash[1]),
});
