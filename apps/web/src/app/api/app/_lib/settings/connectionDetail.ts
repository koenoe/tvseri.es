import 'server-only';

import type {
  AppConnectionDetail,
  ConnectionService,
  ConnectionStatus,
} from '@tvseri.es/schemas';

import { loadActivity } from '@/lib/connections/loadActivity';
import type { NotThisShowRow } from '@/lib/connections/loadNotThisShow';
import {
  forgetLabel,
  NOT_THIS_SHOW_WORDS,
  notThisShowLede,
  notThisShowLine,
} from '@/lib/connections/notThisShow';
import { isLiveStatus } from '@/lib/connections/serviceCard';
import { connectedService } from '@/lib/connections/services';

/**
 * An open pass's page: its marks once the first sync landed, else the
 * link's newest entry; the remembered wrong matches whenever there are
 * any. The review list is `connectionReviewAnswer`'s.
 */
export async function connectionDetailAnswer(
  service: ConnectionService,
  status: ConnectionStatus,
  notThisShow: ReadonlyArray<NotThisShowRow>,
): Promise<Omit<AppConnectionDetail, 'review'>> {
  const { name } = connectedService(service);
  const live = isLiveStatus(status);
  const { latest } = status;
  return {
    activity: live ? await loadActivity(name, status) : null,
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
