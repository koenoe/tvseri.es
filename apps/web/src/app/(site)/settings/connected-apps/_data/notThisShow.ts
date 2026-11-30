import 'server-only';

import {
  type ConnectionService,
  type NotThisShow,
  NotThisShowListSchema,
} from '@tvseri.es/schemas';

import { apiFetch } from '@/lib/api/client';
import { showLabel } from '@/lib/series/showLabel';

/** A remembered title with the show it is not, as the list names it */
export type NotThisShowRow = NotThisShow & Readonly<{ show: string }>;

/**
 * The service's remembered titles (newest first), each with its show
 * ("Task (2025)", from the cached show). Never cached, never rejects: a
 * failed read (or an API from before the list, a 404) leaves the list out.
 */
export async function loadNotThisShow(
  accessToken: string,
  service: ConnectionService,
): Promise<ReadonlyArray<NotThisShowRow>> {
  try {
    const list = await apiFetch('/me/connections/:service/not-this-show', {
      accessToken,
      notFound: 'null',
      params: { service },
      schema: NotThisShowListSchema,
    });
    const items = list?.items ?? [];
    const shows = await Promise.all(
      items.map((item) => showLabel(item.seriesId)),
    );
    return items.map((item, index) => ({
      ...item,
      show: shows[index] ?? 'this series',
    }));
  } catch {
    return [];
  }
}
