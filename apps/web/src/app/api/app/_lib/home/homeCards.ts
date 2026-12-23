import type { AppStills, StillsPick } from '@tvseri.es/schemas';

import { openLabel } from '@/lib/home/homeCopy';
import {
  seasonFacts,
  seasonInStills,
  seasonStills,
} from '@/lib/home/stillsCopy';

import { showTile } from './homeTile';

/**
 * One season in stills as the app's answer, in the words the web's card draws,
 * from the same pure modules.
 */
export function appStills({ season, series, stills }: StillsPick): AppStills {
  return {
    facts: seasonFacts(season),
    open: openLabel(series.title),
    season: { number: season.seasonNumber, poster: season.posterImage },
    show: showTile(series),
    stills: seasonStills({
      seasonNumber: season.seasonNumber,
      seriesTitle: series.title,
      stills,
    }).map((still) => ({ ...still })),
    title: `${series.title}, ${seasonInStills(season.seasonNumber)}`,
  };
}
