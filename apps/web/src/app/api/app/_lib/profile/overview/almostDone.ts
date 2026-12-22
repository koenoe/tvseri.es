import 'server-only';

import type { Overview } from '@tvseri.es/schemas';
import { firstEpisodeOf, formatRuntime } from '@tvseri.es/utils';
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
    const fullTime = finishLabel(item.timeLeftMinutes);
    const shortTime = formatRuntime(item.timeLeftMinutes);
    return {
      backdropColor: '',
      code: item.code,
      episode: item.unwatchedEpisodes[0] ?? firstEpisodeOf(item),
      firstEpisodeNumber: firstEpisodeOf(item),
      poster: item.posterImage,
      season: item.season,
      seasonDone: seg.watched,
      seasonTotal: seg.total,
      seriesId: item.seriesId,
      slug: item.slug,
      timeLeftShort: shortTime,
      timeLeftText: fullTime,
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
