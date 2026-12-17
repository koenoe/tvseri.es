import 'server-only';

import {
  type AppConnectionDetail,
  type ConnectionService,
  type ConnectionStatus,
  episodeCode,
  type RecentScrobble,
} from '@tvseri.es/schemas';

import type { LastShow } from '@/lib/connections/lastShow';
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
  weekLabel,
} from '@/lib/connections/scrobbleWeek';
import { isLiveStatus } from '@/lib/connections/serviceCard';
import { connectedService } from '@/lib/connections/services';

type Activity = NonNullable<AppConnectionDetail['activity']>;

/** A list's moment, as the web's `LocalMoment style="day-first"` */
const dayFirst = (at: number) =>
  ({ at, prefix: '', style: 'day-first' }) as const;

/**
 * The web's `LiveActivity` as data: the spotlight on the newest mark, every
 * mark once for the week (`scrobbleMarks`), and the words its bars and list
 * are named by. Null without a mark, as the web draws nothing then. A
 * service's card and Plex's alike.
 */
export function activityAnswer(
  name: string,
  heading: string,
  {
    recent,
    week,
  }: Readonly<{
    recent: ReadonlyArray<RecentScrobble>;
    week: ReadonlyArray<RecentScrobble>;
  }>,
  show: LastShow,
): Activity | null {
  const latest = recent[0];
  if (!latest) {
    return null;
  }
  return {
    heading,
    latestCount: recent.length,
    marks: scrobbleMarks(recent, week).map((mark) => ({
      at: dayFirst(mark.watchedAt),
      code: episodeCode(mark),
      key: markKey(mark),
      title: mark.title,
    })),
    show: {
      backdrop: show.backdrop ?? '',
      logo: show.logo ?? '',
      title: show.title,
    },
    spotlight: {
      at: dayFirst(latest.watchedAt),
      code: episodeCode(latest),
      episodeTitle: latest.episodeTitle ?? null,
    },
    words: {
      latest: marksLabel(name, null),
      onDay: marksLabel(name, '{day}'),
      week: weekLabel(name),
    },
  };
}

/**
 * An open service card's detail, as the web's `ServiceCard` reads it:
 * the live activity once the first sync landed (`show` loaded for its
 * spotlight), else the link's newest entry; the remembered wrong matches
 * whenever there are any. The review list is `connectionReviewAnswer`'s.
 */
export function connectionDetailAnswer(
  service: ConnectionService,
  status: ConnectionStatus,
  show: LastShow | null,
  notThisShow: ReadonlyArray<NotThisShowRow>,
): Omit<AppConnectionDetail, 'review'> {
  const { copy, name } = connectedService(service);
  const live = isLiveStatus(status);
  const { latest } = status;
  return {
    activity:
      live && show
        ? activityAnswer(name, copy.activityHeading, status, show)
        : null,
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
