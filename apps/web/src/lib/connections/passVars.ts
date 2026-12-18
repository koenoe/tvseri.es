import type { AppBrandColours } from '@tvseri.es/schemas';

/** A pass's ground for CSS: its brand, its ground and the two glows (`litOf`) */
export type PassVars = Readonly<
  Record<
    '--pass-brand' | '--pass-ground' | '--pass-lit' | '--pass-lit2',
    string
  >
>;

/** Thousandths, so a half step (21.5%) stays one */
const percent = (mix: number) => `${Math.round(mix * 1000) / 10}%`;

/**
 * The pass's colours as the custom properties its ground reads
 * (`passes-spec` §1.1), set by the server: a client file never imports the
 * services' colours or `lit.ts` to draw them.
 */
export const passVars = ({
  brand,
  ground,
  lit,
  lit2,
}: Readonly<
  Pick<AppBrandColours, 'brand' | 'ground' | 'lit' | 'lit2'>
>): PassVars => ({
  '--pass-brand': brand,
  '--pass-ground': ground,
  '--pass-lit': percent(lit),
  '--pass-lit2': percent(lit2),
});
