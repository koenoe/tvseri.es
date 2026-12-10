import type { AppIcon } from '@tvseri.es/schemas';

import {
  briefcaseGlyph,
  calendarGlyph,
  clockGlyph,
  eyeGlyph,
  flagGlyph,
  globeGlyph,
  languageGlyph,
  networkGlyph,
  onAirGlyph,
  pinGlyph,
  ruleGlyph,
  seasonGlyph,
  starGlyph,
  tagGlyph,
  trendingGlyph,
  userGlyph,
  usersGlyph,
  variantBuildingGlyph,
  variantBurstGlyph,
  variantFilmStripGlyph,
  variantHourglassGlyph,
  variantTvGlyph,
} from './glyphs';
import type { Glyph } from './types';

/** The glyph an icon name stands for, the name the app's answers carry */
export const GLYPH_BY_NAME: Readonly<Record<AppIcon, Glyph>> = {
  briefcase: briefcaseGlyph,
  calendar: calendarGlyph,
  clock: clockGlyph,
  // a subtitle's eye and star are their outline drawings (as the landings')
  eye: { outline: eyeGlyph.outline },
  flag: flagGlyph,
  globe: globeGlyph,
  language: languageGlyph,
  network: networkGlyph,
  onAir: onAirGlyph,
  pin: pinGlyph,
  rule: ruleGlyph,
  season: seasonGlyph,
  star: { outline: starGlyph.outline },
  tag: tagGlyph,
  trending: trendingGlyph,
  user: userGlyph,
  users: usersGlyph,
  variantBuilding: variantBuildingGlyph,
  variantBurst: variantBurstGlyph,
  variantFilmStrip: variantFilmStripGlyph,
  variantHourglass: variantHourglassGlyph,
  variantTv: variantTvGlyph,
};
