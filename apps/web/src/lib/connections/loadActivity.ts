import 'server-only';

import {
  type AppConnectionDetail,
  episodeCode,
  type RecentScrobble,
} from '@tvseri.es/schemas';

import { PASS_WORDS } from '@/lib/connections/passWords';
import {
  markKey,
  marksLabel,
  scrobbleMarks,
} from '@/lib/connections/scrobbleWeek';
import { loadSeriesOrNull } from '@/lib/series/loaders';

export type PassActivity = NonNullable<AppConnectionDetail['activity']>;

/**
 * A pass's marks for what opens under it: every mark once
 * (`scrobbleMarks`), each with its series' poster from TMDB's cache, and
 * the words around them. Null without a mark. A service's pass and Plex's
 * alike, the app's answer and the web's page.
 */
export async function loadActivity(
  name: string,
  {
    recent,
    week,
  }: Readonly<{
    recent: ReadonlyArray<RecentScrobble>;
    week: ReadonlyArray<RecentScrobble>;
  }>,
): Promise<PassActivity | null> {
  if (recent.length === 0) {
    return null;
  }
  const marks = scrobbleMarks(recent, week);
  const ids = [...new Set(marks.map(({ seriesId }) => seriesId))];
  const posters = new Map(
    await Promise.all(
      ids.map(
        async (id) =>
          [id, (await loadSeriesOrNull(id))?.posterImage ?? null] as const,
      ),
    ),
  );
  return {
    latestCount: recent.length,
    marks: marks.map((mark) => ({
      at: { at: mark.watchedAt, prefix: '', style: 'day-first' },
      code: episodeCode(mark),
      episodeTitle: mark.episodeTitle ?? null,
      key: markKey(mark),
      poster: posters.get(mark.seriesId) ?? null,
      seriesId: mark.seriesId,
      title: mark.title,
    })),
    words: {
      earlier: PASS_WORDS.earlier,
      latest: marksLabel(name, null),
      showMore: PASS_WORDS.showMore,
    },
  };
}
