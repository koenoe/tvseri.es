import type {
  AppCountdown,
  AppStills,
  Premiere,
  StillsPick,
} from '@tvseri.es/schemas';

import { openLabel } from '@/lib/home/homeCopy';
import { countdownDate, countdownSeason } from '@/lib/home/premiereFormat';
import {
  seasonFacts,
  seasonInStills,
  seasonStills,
} from '@/lib/home/stillsCopy';

import { factsOf, showTile } from './homeTile';

/**
 * One season in stills and the Countdown as the app's answer, in the words
 * the web's cards draw, from the same pure modules.
 */

export function appCountdown(premieres: ReadonlyArray<Premiere>): AppCountdown {
  const items = premieres.map((premiere) =>
    showTile(premiere.series, {
      airDate: premiere.date,
      ...factsOf(
        ['date', countdownDate(premiere.date)],
        ['seasons', countdownSeason(premiere.kind, premiere.seasonNumber)],
      ),
    }),
  );
  return {
    items,
    links: items.map(({ title }) => ({ open: openLabel(title) })),
  };
}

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
