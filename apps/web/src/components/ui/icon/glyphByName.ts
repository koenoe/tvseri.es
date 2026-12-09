import type { AppIcon } from '@tvseri.es/schemas';

import {
  calendarGlyph,
  clockGlyph,
  flagGlyph,
  onAirGlyph,
  seasonGlyph,
  usersGlyph,
} from './glyphs';
import type { Glyph } from './types';

/** The glyph an icon name stands for, the name the app's answers carry */
export const GLYPH_BY_NAME: Readonly<Record<AppIcon, Glyph>> = {
  calendar: calendarGlyph,
  clock: clockGlyph,
  flag: flagGlyph,
  onAir: onAirGlyph,
  season: seasonGlyph,
  users: usersGlyph,
};
