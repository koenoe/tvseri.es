import type { AppTileLook } from '@/components/brand/appTiles';

/**
 * A card's two surfaces, one literal class each for every app, read from the
 * variables its `surface` sets (Tailwind can't see a class built at runtime).
 */

/** Available: neutral ground, a 2px top edge in the brand's colour */
export const AVAILABLE_SURFACE =
  'shadow-[inset_0_2px_0_var(--card-brand),inset_0_0_0_1px_rgb(255_255_255/0.07)]';

/** Connected: the brand-tinted panel, at the card's tint strengths */
export const CONNECTED_SURFACE =
  'bg-(color:--card-ground) bg-[linear-gradient(180deg,color-mix(in_srgb,var(--card-brand)_var(--card-tint-top),transparent)_0%,color-mix(in_srgb,var(--card-brand)_var(--card-tint-mid),transparent)_28%,color-mix(in_srgb,var(--card-brand)_var(--card-tint-end),transparent)_100%)] shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--card-brand)_var(--card-tint-edge),transparent)]';

/** A coloured brand's tint */
export const BRAND_TINT =
  '[--card-tint-top:20%] [--card-tint-mid:12%] [--card-tint-end:10%] [--card-tint-edge:30%]';

/** A near-white brand's (Apple TV+'s silver, HBO Max's white): lighter */
export const PALE_TINT =
  '[--card-tint-top:10%] [--card-tint-mid:6%] [--card-tint-end:5%] [--card-tint-edge:20%]';

/** One app's brand classes. Full class strings, so Tailwind sees each one */
export type AppBrandLook = AppTileLook &
  Readonly<{
    /** A receiving status dot */
    dot: string;
    /** The fact pills after the state pill; the skeleton draws the same */
    facts: ReadonlyArray<string>;
    /** The hairline under rows on the connected panel */
    hairline: string;
    /** A connected state pill, filled with the brand's colour */
    pill: string;
    /**
     * The surfaces' variables: `--card-brand`, the connected panel's
     * `--card-ground` and its tint (`BRAND_TINT`, `PALE_TINT` or its own)
     */
    surface: string;
  }>;
