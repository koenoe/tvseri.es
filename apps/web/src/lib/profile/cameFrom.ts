import {
  WATCH_SOURCES,
  type WatchSource,
  type WatchSourceCounts,
  WatchSourceSchema,
} from '@tvseri.es/schemas';
import { formatGrouped } from '@tvseri.es/utils';
import * as v from 'valibot';

/**
 * History's Came from (HS Final 3 and 4): which sources someone's watches
 * came from, with counts, for the sidebar's fold and the phone's sheet.
 */

export type CameFromRow = Readonly<{ source: WatchSource; count: number }>;

export type CameFrom = Readonly<{
  /** Every episode, undated ones too: the header's count */
  everything: number;
  /** The sources with a count, in `WATCH_SOURCES` order (a row never moves) */
  rows: ReadonlyArray<CameFromRow>;
  /** Older marks nothing names: why the rows don't add up */
  unknown: number;
}>;

/** The list, or null with fewer than two sources (nothing to pick between) */
export function cameFrom(counts: WatchSourceCounts): CameFrom | null {
  const rows = WATCH_SOURCES.flatMap((source) => {
    const count = counts.sources[source] ?? 0;
    return count > 0 ? [{ count, source }] : [];
  });
  if (rows.length < 2) {
    return null;
  }
  const named = rows.reduce((sum, row) => sum + row.count, 0);
  return { everything: named + counts.unknown, rows, unknown: counts.unknown };
}

/** "200 older marks have no source to show.", or null */
export function unknownLine(unknown: number): string | null {
  if (unknown <= 0) {
    return null;
  }
  return unknown === 1
    ? '1 older mark has no source to show.'
    : `${formatGrouped(unknown)} older marks have no source to show.`;
}

/** `?from=`: a source, else null (a malformed one shows everything) */
export function parseFrom(
  value: string | ReadonlyArray<string> | null | undefined,
): WatchSource | null {
  const first = Array.isArray(value) ? value[0] : value;
  return v.is(WatchSourceSchema, first) ? first : null;
}
