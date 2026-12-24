import 'server-only';

import { episodeCode, type Overview, seasonCode } from '@tvseri.es/schemas';
import { formatRuntime, plural } from '@tvseri.es/utils';
import { formatAirWeekdayDate } from '@/lib/format/airDate';
import type { OwnerLane } from './lane';

/** Out since the last visit; a quiet day names what comes next */
export function outNowLane(
  overview: Overview,
  now: number,
): OwnerLane<'outNow'> {
  const outNowItems = overview.outNow.map((item) => {
    if (item.kind === 'episode') {
      return {
        airDate: item.airDate,
        backdropColor: '',
        cancelled: false as const,
        code:
          item.code ??
          episodeCode({
            episodeNumber: item.episode ?? 1,
            seasonNumber: item.season,
          }),
        episode: item.episode ?? 1,
        footnote: null,
        kind: 'episode' as const,
        poster: item.posterImage,
        runtimeText: formatRuntime(item.runtimeMinutes),
        season: item.season,
        seriesId: item.seriesId,
        subtitle: item.airDate ? formatAirWeekdayDate(item.airDate, now) : '',
        title: item.title,
      };
    }
    const countText = plural(item.episodes ?? 0, 'episode');
    const rt = formatRuntime(item.runtimeMinutes);
    return {
      airDate: '',
      backdropColor: '',
      // `subtitle` says it; builds up to 1.0's first add the word again on true
      cancelled: false as const,
      code: seasonCode(item.season),
      episode: 1,
      footnote: rt ? `${countText} · ${rt}` : countText,
      kind: 'season-complete' as const,
      poster: item.posterImage,
      runtimeText: rt,
      season: item.season,
      seriesId: item.seriesId,
      subtitle: item.cancelled
        ? `Season ${item.season} complete · cancelled`
        : `Season ${item.season} complete`,
      title: item.title,
    };
  });
  const firstComingUp = overview.comingUp[0];
  const nextComingUpText = firstComingUp
    ? `Next: ${firstComingUp.title}, ${formatAirWeekdayDate(firstComingUp.date, now)}`
    : null;
  return { items: outNowItems, nextComingUpText };
}
