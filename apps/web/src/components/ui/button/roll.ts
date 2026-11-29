import { variantDiceGlyph } from '@/components/ui/icon/glyphs';

/** Deal another show: Home's Pick one for me result and its placeholder say and draw it alike */
export const ROLL_LABEL = 'Roll again';
export const ROLL_GLYPH = variantDiceGlyph;

/**
 * Roll again is `aria-disabled` while the cards shuffle, yet looks as it did:
 * the shuffle itself shows the press landed, and a pill that dimmed and
 * flipped its cursor for under a second read as a flicker
 */
export const ROLL_STEADY =
  'aria-disabled:cursor-pointer aria-disabled:opacity-100';
