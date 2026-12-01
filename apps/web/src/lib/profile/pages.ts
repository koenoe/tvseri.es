import 'server-only';

import type { HistoryPage, Page, WatchSource } from '@tvseri.es/schemas';

import { apiFetch } from '@/lib/api/client';

import {
  type ApiFollowItem,
  type DiaryItem,
  type FollowItem,
  toDiaryItem,
  toFollowItem,
} from './views';

/**
 * One page of a profile's lists, history or follows (signed-in
 * readers only, so always with the viewer's token). Shared by the
 * sub-pages' first render and the `/api/u/*` route handlers that load the
 * next pages.
 */

type Read = Readonly<{
  accessToken: string;
  cursor?: string | null;
  limit?: number;
  userId: string;
}>;

/**
 * A History page: `newer` (only on a filtered range's first read) is when
 * the source's oldest watch after the range is, null for none
 */
export type HistoryDiaryPage = Page<DiaryItem> &
  Readonly<{ newer?: number | null }>;

/**
 * A filtered read takes at most this many pages to find a watch: the API
 * reads up to 2,000 items a page for a source (100,000 in all), so a rare
 * one can answer empty pages with a cursor, and the list's next read only
 * fires as you scroll, never for a page that added nothing
 */
const FILTERED_READS = 50;

/**
 * History, newest first. With `startDate` and `endDate` (ISO, both or
 * neither: the API ignores one alone) only that range; a cursor continues
 * only under the range it came from. `from`: only that source's watches,
 * read on until one is found (or none are left). `openImport`: the owner's
 * last import while it can be undone, whose episodes' tag links there.
 */
export async function loadHistoryPage({
  accessToken,
  cursor,
  endDate,
  from,
  limit,
  openImport = null,
  startDate,
  userId,
}: Read &
  Readonly<{
    startDate?: string;
    endDate?: string;
    from?: WatchSource;
    openImport?: string | null;
  }>): Promise<HistoryDiaryPage> {
  const items: DiaryItem[] = [];
  let next = cursor ?? null;
  let newer: number | null | undefined;
  for (let read = 0; read < (from ? FILTERED_READS : 1); read++) {
    const page = await apiFetch<HistoryPage>('/user/:id/watched', {
      accessToken,
      params: { id: userId },
      query: {
        cursor: next ?? undefined,
        end_date: endDate,
        ...(from ? { from } : {}),
        limit,
        start_date: startDate,
      },
    });
    if (read === 0 && page.newer !== undefined) {
      newer = page.newer;
    }
    items.push(...page.items.map((item) => toDiaryItem(item, openImport)));
    next = page.nextCursor;
    if (items.length > 0 || !next) {
      break;
    }
  }
  return {
    items,
    nextCursor: next,
    ...(newer === undefined ? {} : { newer }),
  };
}

/** `include=watching` reads two small items per row: the API takes at most 24 a page */
const WATCHING_PAGE = 24;

/**
 * A follow list's page for someone else's Circle: each person with what
 * they are watching now (`include=watching`), 24 rows a page.
 */
export async function loadFollowPage(
  type: 'followers' | 'following',
  { accessToken, cursor, userId }: Read,
): Promise<Page<FollowItem>> {
  const page = await apiFetch<Page<ApiFollowItem>>(`/user/:id/${type}`, {
    accessToken,
    params: { id: userId },
    query: {
      cursor: cursor ?? undefined,
      include: 'watching',
      limit: WATCHING_PAGE,
    },
  });
  return { items: page.items.map(toFollowItem), nextCursor: page.nextCursor };
}
