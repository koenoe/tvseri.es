import 'server-only';

import type { Overview } from '@tvseri.es/schemas';
import { firstEpisodeOf } from '@tvseri.es/utils';
import {
  closestLabel,
  finishLabel,
  seasonSegments,
} from '@/lib/profile/almostDoneCopy';
import type { OwnerLane } from './lane';

/** The seasons nearly watched */
export function almostDoneLane({
  almostDone,
}: Overview): OwnerLane<'almostDone'> {
  const almostDoneItems = almostDone.items.map((item) => {
    const seg = seasonSegments(item);
    return {
      backdropColor: '',
      code: item.code,
      episode: item.unwatchedEpisodes[0] ?? firstEpisodeOf(item),
      poster: item.posterImage,
      season: item.season,
      seasonDone: seg.watched,
      seasonTotal: seg.total,
      seriesId: item.seriesId,
      timeLeftText: finishLabel(item.timeLeftMinutes),
      title: item.title,
      toGo: item.toGo,
    };
  });
  const closest = almostDone.closest;
  const almostDoneClosestText = closest
    ? `Closest is ${closest.title}, ${closestLabel(closest.toGo)}.`
    : null;
  return { closestText: almostDoneClosestText, items: almostDoneItems };
}
