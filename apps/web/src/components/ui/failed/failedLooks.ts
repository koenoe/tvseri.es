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
