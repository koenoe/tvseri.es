import type { AppTileLook } from '@/components/brand/appTiles';

/**
 * The brands' tint strengths, as literal classes (Tailwind can't see a
 * class built at runtime)
 */

/** A coloured brand's tint */
export const BRAND_TINT =
  '[--card-tint-top:20%] [--card-tint-mid:12%] [--card-tint-end:10%] [--card-tint-edge:30%]';

/** A near-white brand's (Apple TV+'s silver, HBO Max's white): lighter */
export const PALE_TINT =
  '[--card-tint-top:10%] [--card-tint-mid:6%] [--card-tint-end:5%] [--card-tint-edge:20%]';

/** Full class strings, so Tailwind sees each one */
export type AppBrandLook = AppTileLook &
  Readonly<{
    /** A receiving status dot */
    dot: string;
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
