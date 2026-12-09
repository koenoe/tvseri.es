import 'server-only';

import type { AppProfileHistory, WatchSource } from '@tvseri.es/schemas';
import { formatRuntime } from '@tvseri.es/utils';
import type { ViewerContext } from '@/auth/viewerContext';
import { isUnavailable } from '@/lib/cache/unavailable';
import { isNewToViewer } from '@/lib/marking/librarySets';
import { fetchLibraryIds } from '@/lib/marking/server/api';
import { parseFrom } from '@/lib/profile/cameFrom';
import {
  buildDiary,
  newerMonth as computeNewerMonth,
  monthIndex,
  openingMonth,
  parseMonthKey,
  undatedLine,
} from '@/lib/profile/diary';
import { filterZero as computeFilterZero } from '@/lib/profile/filterZero';
import {
  loadCameFrom,
  loadHistoryStart,
  loadNewerMonth,
  loadOpenImport,
} from '@/lib/profile/history';
import { loadHistoryPage } from '@/lib/profile/pages';
import { sourceLabel, sourceLogo, sourceName } from '@/lib/watchSource/look';
import { recordSourceLookOf } from '../series/tiles';
import { optionalProfileRead, requireAppProfile } from './profileUser';

/** A row's or a line's tag: a mark made here too, in a mixed run (`runTags`) */
const toRecordSource = (tag: Readonly<{ source: WatchSource }> | null) =>
  tag ? recordSourceLookOf(tag.source) : null;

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
  const within = parseMonthKey(searchParams.get('within'));
  const cursor = searchParams.get('cursor') ?? undefined;
  const openImport = await loadOpenImport(viewer, isOwner);
  const read = { accessToken: token, openImport, userId: user.id };

  const [cameFromResult, viewerLibrary] = await Promise.all([
    loadCameFrom(read, from),
    isOwner
      ? Promise.resolve(null)
      : optionalProfileRead(fetchLibraryIds(token)),
  ]);

  let items = [] as Awaited<ReturnType<typeof loadHistoryPage>>['items'];
  let nextCursor: string | null = null;
  let newerTs: number | null | undefined;
  let newerMonthBlock: AppProfileHistory['newerMonth'] = null;
  let timeZone = 'UTC';
  let jumpData: AppProfileHistory['jump'] = { thisWeek: null, years: [] };
  let undatedCount = 0;
  let episodesCount = cameFromResult.list?.everything ?? 0;

  if (within) {
    const newerRes = await loadNewerMonth(
      read,
      within,
      cameFromResult.from ?? undefined,
    );
    items = newerRes.items;
    nextCursor = newerRes.nextCursor;
    if (newerRes.prevCursor) {
      const start = await loadHistoryStart(
        read,
        within,
        isOwner,
        now,
        cameFromResult.from,
      );
      timeZone = start.timeZone;
      if (!isUnavailable(start.years)) {
        const index = monthIndex(start.years.years);
        newerMonthBlock = computeNewerMonth(within, index);
        undatedCount = start.years.undated;
        episodesCount =
          episodesCount ||
          start.years.years.reduce((sum, y) => sum + y.episodes, 0) +
            start.years.undated;
        jumpData = {
          thisWeek:
            start.week && !isUnavailable(start.week)
              ? {
                  count: start.week.episodes,
                  latestLabel: start.week.last,
                }
              : null,
          years: index.map((y) => ({
            count: y.episodes,
            months: y.months.map((m) => ({
              count: m.episodes,
              key: m.key,
              label: m.title,
              runtimeText: '',
              shortLabel: m.label,
            })),
            year: y.year,
          })),
        };
      }
    }
  } else if (cursor) {
    const [page, start] = await Promise.all([
      loadHistoryPage({
        ...read,
        cursor,
        ...(cameFromResult.from ? { from: cameFromResult.from } : {}),
        limit: 100,
      }),
      loadHistoryStart(read, month, isOwner, now, cameFromResult.from),
    ]);
    items = page.items;
    nextCursor = page.nextCursor;
    newerTs = page.newer;
    timeZone = start.timeZone;
    if (!isUnavailable(start.years)) {
      const index = monthIndex(start.years.years);
      undatedCount = start.years.undated;
      episodesCount =
        episodesCount ||
        start.years.years.reduce((sum, y) => sum + y.episodes, 0) +
          start.years.undated;
      jumpData = {
        thisWeek:
          start.week && !isUnavailable(start.week)
            ? {
                count: start.week.episodes,
                latestLabel: start.week.last,
              }
            : null,
        years: index.map((y) => ({
          count: y.episodes,
          months: y.months.map((m) => ({
            count: m.episodes,
            key: m.key,
            label: m.title,
            runtimeText: '',
            shortLabel: m.label,
          })),
          year: y.year,
        })),
      };
    }
  } else {
    const start = await loadHistoryStart(
      read,
      month,
      isOwner,
      now,
      cameFromResult.from,
    );
    items = start.first.items;
    nextCursor = start.first.nextCursor;
    newerTs = start.first.newer;
    timeZone = start.timeZone;

    if (!isUnavailable(start.years)) {
      const index = monthIndex(start.years.years);
      const opened = openingMonth(index, month);
      if (month && opened) {
        newerMonthBlock = computeNewerMonth(opened, index);
      }
      undatedCount = start.years.undated;
      episodesCount =
        episodesCount ||
        start.years.years.reduce((sum, y) => sum + y.episodes, 0) +
          start.years.undated;
      jumpData = {
        thisWeek:
          start.week && !isUnavailable(start.week)
            ? {
                count: start.week.episodes,
                latestLabel: start.week.last,
              }
            : null,
        years: index.map((y) => ({
          count: y.episodes,
          months: y.months.map((m) => ({
            count: m.episodes,
            key: m.key,
            label: m.title,
            runtimeText: '',
            shortLabel: m.label,
          })),
          year: y.year,
        })),
      };
    }
  }

  const yearsForDiary = jumpData.years.map((y) => ({
    episodes: y.count,
    months: Array.from({ length: 12 }, (_, idx) => {
      const key = `${y.year}-${String(idx + 1).padStart(2, '0')}`;
      const match = y.months.find((m) => m.key === key);
      return {
        episodes: match?.count ?? 0,
        minutes: 0,
      };
    }),
    year: y.year,
  }));

  const months = buildDiary(items, yearsForDiary, timeZone);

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
          slug: row.slug,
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
    newer: newerTs,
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
          activeLabel: cameFromResult.from
            ? sourceLabel(cameFromResult.from)
            : null,
          sources: cameFromResult.list.rows.map((r) => ({
            count: r.count,
            id: r.source,
            label: r.label,
            logo: sourceLogo(r.source),
            name: sourceName(r.source),
          })),
          totalCount: cameFromResult.list.everything,
          unknownLine: cameFromResult.list.caption,
        }
      : null,
    episodesCount,
    filterZero,
    isOwner,
    jump: jumpData,
    months: mappedMonths,
    newerMonth: newerMonthBlock,
    nextCursor,
    timeZone,
    undatedCount,
    undatedLine:
      nextCursor === null ? undatedLine(undatedCount, isOwner) : null,
    username: user.username,
  };
}
