import {
  calendarGlyph,
  globeGlyph,
  languageGlyph,
  tagGlyph,
  variantBuildingGlyph,
  variantHourglassGlyph,
} from '@/components/ui/icon/glyphs';
import type { Glyph } from '@/components/ui/icon/types';

/** Each browse section's icon: a calm tile's, and the pair's halves' */
export const SECTION_GLYPHS = {
  country: globeGlyph,
  decade: calendarGlyph,
  duration: variantHourglassGlyph,
  language: languageGlyph,
  network: variantBuildingGlyph,
  theme: tagGlyph,
} as const satisfies Readonly<Record<string, Glyph>>;
