import type { IconSize } from '@/components/ui/icon/types';

/**
 * A record each place keeps with itself: its box, the column its title and line
 * sit in (none: they sit in the box), the title and the line under it (none: a
 * one-line card).
 */
export type FailedLook = Readonly<{
  body?: string;
  box: string;
  text?: string;
  title: string;
}>;

export type TryAgainLook = Readonly<{ className: string; glyph: IconSize }>;

/**
 * Every failed card's ground: the page colour a step lighter, so the card
 * reads as raised on any series' or the site's own colour
 */
export const FAILED_TINT =
  'bg-[color-mix(in_srgb,var(--color-page)_96%,white)]';
