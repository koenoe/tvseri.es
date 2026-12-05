import {
  bingeGlyph,
  bookmarkGlyph,
  calendarGlyph,
  checkGlyph,
  clockGlyph,
  completeGlyph,
  flagGlyph,
  heartGlyph,
  onAirGlyph,
  progressGlyph,
  stopGlyph,
} from '@/components/ui/icon/glyphs';
import type { Glyph, ToggleGlyph } from '@/components/ui/icon/types';

import type { TileFactKind } from '@/lib/profile/tileView';

/** Each tile fact's 13px glyph; `plain` has none */
export const FACT_GLYPH: Readonly<
  Record<TileFactKind, Glyph | ToggleGlyph | null>
> = {
  binge: bingeGlyph,
  ended: flagGlyph,
  favourite: heartGlyph,
  finished: completeGlyph,
  nextEpisode: calendarGlyph,
  ongoing: onAirGlyph,
  plain: null,
  runtime: clockGlyph,
  seen: progressGlyph,
  snoozed: clockGlyph,
  stopped: stopGlyph,
  upToDate: checkGlyph,
  watching: progressGlyph,
  watchlist: bookmarkGlyph,
};
