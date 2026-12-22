import 'server-only';

import type { Circle } from '@tvseri.es/schemas';
import { knownColorOrEmpty } from '@tvseri.es/utils';
import { showYears } from '@/lib/home/showFacts';
import { logoRatioOf } from '@/lib/home/slide';
import { pickReason, seasonsAndEpisodes } from '@/lib/profile/circleCopy';
import { type OwnerLane, showOf } from './lane';

/** From your circle: its picks, without a series that's gone */
export async function circleLane(circle: Circle): Promise<OwnerLane<'circle'>> {
  const rawPicks = circle.picks;
  const circleSeries = await Promise.all(
    rawPicks.map((p) => showOf(p.show.id)),
  );
  const circlePicks = rawPicks.flatMap((pick, idx) => {
    const series = circleSeries[idx];
    if (!series) {
      return [];
    }
    return [
      {
        backdrop: series.backdropImage ?? '',
        backdropColor: knownColorOrEmpty(series.backdropColor),
        logo: series.titleTreatmentImage ?? '',
        logoRatio: logoRatioOf(series),
        people: pick.people.map((person) => ({
          level: person.level,
          sharedCount: 0,
          username: person.username,
        })),
        reason: pickReason(pick),
        seasonsEpisodes:
          seasonsAndEpisodes(series.numberOfSeasons, series.numberOfEpisodes) ??
          '',
        seriesId: series.id,
        slug: series.slug,
        title: series.title,
        year: showYears(series),
      },
    ];
  });
  return { followingCount: circle.followingCount, picks: circlePicks };
}
