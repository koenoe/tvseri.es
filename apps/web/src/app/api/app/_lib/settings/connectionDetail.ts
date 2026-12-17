import 'server-only';

import {
  type AppConnectionDetail,
  type ConnectionService,
  type ConnectionStatus,
  episodeCode,
  type RecentScrobble,
} from '@tvseri.es/schemas';

import type { NotThisShowRow } from '@/lib/connections/loadNotThisShow';
import {
  forgetLabel,
  NOT_THIS_SHOW_WORDS,
  notThisShowLede,
  notThisShowLine,
} from '@/lib/connections/notThisShow';
import {
  markKey,
  marksLabel,
  scrobbleMarks,
} from '@/lib/connections/scrobbleWeek';
import { isLiveStatus } from '@/lib/connections/serviceCard';
import { connectedService } from '@/lib/connections/services';

type Activity = NonNullable<AppConnectionDetail['activity']>;

/** A list's moment, as the web's `LocalMoment style="day-first"` */
const dayFirst = (at: number) =>
  ({ at, prefix: '', style: 'day-first' }) as const;

/**
 * A pass's marks for its page: every mark once for the week
 * (`scrobbleMarks`) and the list's label. Null without a mark. A service's
 * pass and Plex's alike.
 */
export function activityAnswer(
  name: string,
  {
    recent,
    week,
  }: Readonly<{
    recent: ReadonlyArray<RecentScrobble>;
    week: ReadonlyArray<RecentScrobble>;
  }>,
): Activity | null {
  if (recent.length === 0) {
    return null;
  }
  return {
    latestCount: recent.length,
    marks: scrobbleMarks(recent, week).map((mark) => ({
      at: dayFirst(mark.watchedAt),
      code: episodeCode(mark),
      key: markKey(mark),
      title: mark.title,
    })),
    words: { latest: marksLabel(name, null) },
  };
}

/**
 * An open pass's page: its marks once the first sync landed, else the
 * link's newest entry; the remembered wrong matches whenever there are
 * any. The review list is `connectionReviewAnswer`'s.
 */
export function connectionDetailAnswer(
  service: ConnectionService,
  status: ConnectionStatus,
  notThisShow: ReadonlyArray<NotThisShowRow>,
): Omit<AppConnectionDetail, 'review'> {
  const { name } = connectedService(service);
  const live = isLiveStatus(status);
  const { latest } = status;
  return {
    activity: live ? activityAnswer(name, status) : null,
    latest:
      !live && latest
        ? {
            at: { at: latest.watchedAt, prefix: 'Watched ', style: 'at' },
            episodeTitle: latest.episodeTitle,
            title: latest.title,
          }
        : null,
    notThisShow:
      notThisShow.length === 0
        ? null
        : {
            items: notThisShow.map((row) => {
              const line = notThisShowLine(row.serviceTitle, row.show);
              return {
                at: { at: row.at, prefix: '', style: 'day' },
                forgetLabel: forgetLabel(line),
                line,
                seriesId: row.seriesId,
                title: row.title,
              };
            }),
            lede: notThisShowLede(name),
            title: NOT_THIS_SHOW_WORDS.title,
            words: { forget: NOT_THIS_SHOW_WORDS.forget },
          },
  };
}
