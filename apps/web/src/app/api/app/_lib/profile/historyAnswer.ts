import 'server-only';

import type { AppProfileHistory, WatchSource } from '@tvseri.es/schemas';
import { formatRuntime } from '@tvseri.es/utils';
import type { ViewerContext } from '@/auth/viewerContext';
import { isUnavailable, type Unavailable } from '@/lib/cache/unavailable';
import { isNewToViewer } from '@/lib/marking/librarySets';
import { fetchLibraryIds } from '@/lib/marking/server/api';
import { parseFrom } from '@/lib/profile/cameFrom';
import {
  buildDiary,
  monthIndex,
  newerMonth,
  openingMonth,
  parseMonthKey,
  undatedLine,
} from '@/lib/profile/diary';
import { filterZero as computeFilterZero } from '@/lib/profile/filterZero';
import {
  loadCameFrom,
  loadHistoryStart,
  loadHistoryTimeZone,
  loadHistoryYears,
  loadOpenImport,
} from '@/lib/profile/history';
import { loadHistoryPage } from '@/lib/profile/pages';
import { sourceLabel } from '@/lib/watchSource/look';
import { optionalRead } from '../optionalRead';
import { recordSourceLookOf } from '../series/tiles';
import { requireAppProfile } from './profileUser';

/** A row's or a line's tag: a mark made here too, in a mixed run (`runTags`) */
const toRecordSource = (tag: Readonly<{ source: WatchSource }> | null) =>
  tag ? recordSourceLookOf(tag.source) : null;

type HistoryStart = Awaited<ReturnType<typeof loadHistoryStart>>;

/**
 * An older page in the first one's shape: its rows, and the years its month
 * lines and undated line read. The app adds it to the months it has, so the
 * newest page and This week are not read again.
 */
async function loadOlder(
  read: Parameters<typeof loadHistoryPage>[0],
): Promise<HistoryStart> {
  const [first, timeZone, years] = await Promise.all([
    loadHistoryPage(read),
    loadHistoryTimeZone(read.userId),
    loadHistoryYears(read.userId),
  ]);
  return { first, timeZone, week: null, years };
}

/**
 * What the year index gives every page alike: the jump menu (This week,
 * then each year's months), the undated count and the all-time total (for
 * when the source list didn't give one)
 */
function countedOf(
  week: HistoryStart['week'],
  years: Exclude<HistoryStart['years'], Unavailable>,
  index: ReturnType<typeof monthIndex>,
) {
  const jump: AppProfileHistory['jump'] = {
    thisWeek: week && !isUnavailable(week) ? { count: week.episodes } : null,
    years: index.map((y) => ({
      count: y.episodes,
      months: y.months.map((m) => ({
        count: m.episodes,
        key: m.key,
        label: m.title,
        shortLabel: m.label,
      })),
      year: y.year,
    })),
  };
  return {
    jump,
    total: years.years.reduce((sum, y) => sum + y.episodes, 0) + years.undated,
    undated: years.undated,
  };
}

/** `GET /api/app/u/[username]/history` */
export async function answerProfileHistory(
  viewer: ViewerContext,
  username: string,
  searchParams: URLSearchParams,
): Promise<AppProfileHistory> {
  const { isOwner, user } = await requireAppProfile(viewer, username);
  const token = viewer.accessToken;
  const now = Date.now();

  const from = parseFrom(searchParams.get('from'));
  const month = parseMonthKey(searchParams.get('month'));
  const cursor = searchParams.get('cursor') ?? undefined;
  const openImport = await loadOpenImport(viewer, isOwner);
  const read = { accessToken: token, openImport, userId: user.id };

  const [cameFromResult, viewerLibrary] = await Promise.all([
    loadCameFrom(read, from),
    isOwner ? Promise.resolve(null) : optionalRead(fetchLibraryIds(token)),
  ]);

  const { first, timeZone, week, years } = cursor
    ? await loadOlder({
        ...read,
        cursor,
        ...(cameFromResult.from ? { from: cameFromResult.from } : {}),
        limit: 100,
      })
    : await loadHistoryStart(read, month, isOwner, now, cameFromResult.from);
  const { nextCursor } = first;

  const index = isUnavailable(years) ? [] : monthIndex(years.years);
  const counted = isUnavailable(years) ? null : countedOf(week, years, index);
  const opened = month ? openingMonth(index, month) : null;
  const months = buildDiary(
    first.items,
    isUnavailable(years) ? undefined : years.years,
    timeZone,
  );

  const seenNewToYou = new Set<number>();
  const mappedMonths: AppProfileHistory['months'] = months.map((m) => ({
    days: m.days.map((d) => ({
      day: d.day,
      key: d.key,
      rows: d.rows.map((row) => {
        const isNew =
          !isOwner &&
          !seenNewToYou.has(row.seriesId) &&
          viewerLibrary !== null &&
          isNewToViewer(viewerLibrary, row.seriesId);
        if (isNew) {
          seenNewToYou.add(row.seriesId);
        }
        return {
          backdropColor: '',
          bulk: row.bulk,
          countText: row.countText,
          episodes: row.episodes.map((ep) => ({
            code: ep.code,
            episode: ep.episode,
            key: ep.key,
            runtimeMinutes: Math.max(0, ep.runtime),
            runtimeText:
              ep.runtime > 0 ? (formatRuntime(ep.runtime) ?? '') : '',
            season: ep.season,
            source: toRecordSource(ep.tag),
            title: ep.title,
          })),
          episodeTitle: row.title,
          isNewToYou: isNew,
          key: row.key,
          onWatchlist: viewerLibrary?.watchlist.includes(row.seriesId) ?? false,
          poster: row.poster ?? '',
          range: row.range,
          runtimeMinutes: Math.max(0, row.runtime),
          runtimeText:
            row.runtime > 0 ? (formatRuntime(row.runtime) ?? '') : '',
          season: row.season,
          seriesId: row.seriesId,
          source: toRecordSource(row.tag),
          title: row.show,
        };
      }),
      weekday: d.weekday,
    })),
    key: m.key,
    summary: m.line,
    title: m.title,
  }));

  const fz = computeFilterZero({
    first: mappedMonths[0]?.key ?? null,
    from: cameFromResult.from,
    month,
    newer: first.newer,
    timeZone,
  });

  const filterZero = fz
    ? {
        body: fz.next
          ? `The next month with some is ${fz.next.title}.`
          : 'Nothing logged from this source.',
        nextMonthKey: fz.next?.key ?? null,
        nextMonthTitle: fz.next?.title ?? null,
        title: fz.month
          ? `Nothing from ${sourceLabel(cameFromResult.from!)} in ${fz.month.title}`
          : `Nothing from ${sourceLabel(cameFromResult.from!)}`,
      }
    : null;

  return {
    cameFrom: cameFromResult.list
      ? {
          active: cameFromResult.from,
          activeCount: cameFromResult.total?.count ?? null,
          sources: cameFromResult.list.rows.map((r) => ({
            count: r.count,
            id: r.source,
            label: r.label,
          })),
          totalCount: cameFromResult.list.everything,
          unknownLine: cameFromResult.list.caption,
        }
      : null,
    episodesCount: cameFromResult.list?.everything || counted?.total || 0,
    filterZero,
    isOwner,
    jump: counted?.jump ?? { thisWeek: null, years: [] },
    months: mappedMonths,
    newerMonth: opened ? newerMonth(opened, index) : null,
    nextCursor,
    undatedLine:
      nextCursor === null ? undatedLine(counted?.undated ?? 0, isOwner) : null,
    username: user.username,
  };
}
