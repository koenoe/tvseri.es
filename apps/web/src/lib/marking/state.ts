import {
  episodeCode,
  type LibraryIds,
  type LibraryList,
  type MarkWhen,
  watchSourceOf,
} from '@tvseri.es/schemas';
import { caughtUpState } from '@tvseri.es/utils';

import { isStarted, seriesProgress } from './progress';

import type {
  EpisodeCode,
  MarkingOp,
  SeriesBase,
  SeriesSeed,
  WatchRecord,
} from './types';

/**
 * The store's records for watched items as the API returns them (a seed, a
 * write's answer). Every field Undo needs to put a record back is kept.
 */
export const recordsFrom = (
  items: NonNullable<SeriesSeed['watched']>,
): Record<EpisodeCode, WatchRecord> => {
  const records: Record<EpisodeCode, WatchRecord> = {};
  for (const item of items) {
    const source = watchSourceOf({
      importId: item.importId,
      source: item.source,
      watchProviderName: item.watchProviderName,
    });
    records[episodeCode(item)] = {
      runtime: item.runtime ?? 0,
      watchedAt: item.watchedAt,
      ...(item.dateUnknown ? { dateUnknown: true } : {}),
      ...(item.watchProviderName ? { provider: item.watchProviderName } : {}),
      ...(item.importId ? { importId: item.importId } : {}),
      ...(source ? { source } : {}),
    };
  }
  return records;
};

/** The store's base for a seed (server truth for one show). */
export function seedToBase(seed: SeriesSeed): SeriesBase {
  const watched = recordsFrom(seed.watched ?? []);
  return {
    over: seed.over,
    prefs: seed.status
      ? {
          firstTrackingAnsweredAt: seed.status.prefs.firstTrackingAnsweredAt,
          neverAskBefore: seed.status.prefs.neverAskBefore,
          paused: seed.status.prefs.paused ?? null,
          snoozedUntil: seed.status.prefs.snoozedUntil ?? null,
          stoppedAt: seed.status.prefs.stoppedAt ?? null,
          waitSeason: seed.status.prefs.waitSeason ?? null,
        }
      : null,
    seasons: seed.seasons,
    seriesId: seed.seriesId,
    skipped: [...(seed.status?.prefs.skipped ?? [])].sort(),
    status: seed.status
      ? {
          isFavorited: seed.status.isFavorited,
          isWatchlisted: seed.status.isWatchlisted,
        }
      : null,
    watched,
    ...(seed.unavailable ? { unavailable: true } : {}),
  };
}

const without = (
  codes: ReadonlyArray<EpisodeCode>,
  drop: ReadonlySet<EpisodeCode>,
) => codes.filter((code) => !drop.has(code));

/**
 * Applies one change. Marking clears "skipped" for those episodes (the API
 * does the same in the mark request); skipping never touches watched records
 * (a skipped episode is never watched: the UI only skips unwatched ones).
 */
export function applyOp(base: SeriesBase, op: MarkingOp): SeriesBase {
  switch (op.kind) {
    case 'mark': {
      const codes = new Set(Object.keys(op.records));
      return {
        ...base,
        skipped: without(base.skipped, codes),
        watched: { ...base.watched, ...op.records },
      };
    }
    case 'unmark': {
      const watched = { ...base.watched };
      for (const code of op.codes) {
        delete watched[code];
      }
      return { ...base, watched };
    }
    case 'skip': {
      const skipped = new Set([...base.skipped, ...op.codes]);
      return { ...base, skipped: [...skipped].sort() };
    }
    case 'unskip':
      return { ...base, skipped: without(base.skipped, new Set(op.codes)) };
    case 'list': {
      const status = base.status ?? {
        isFavorited: false,
        isWatchlisted: false,
      };
      return {
        ...base,
        status:
          op.list === 'favorites'
            ? { ...status, isFavorited: op.value }
            : { ...status, isWatchlisted: op.value },
      };
    }
    case 'prefs': {
      const prefs = base.prefs ?? {
        firstTrackingAnsweredAt: null,
        neverAskBefore: false,
      };
      return { ...base, prefs: { ...prefs, ...op.patch } };
    }
  }
}

export type PendingOp = Readonly<{ id: number; op: MarkingOp }>;

/**
 * The API parks a show's watchlist entry while a regular episode is
 * watched and puts it back when none is: `isWatchlisted` in a base is the
 * entry, this is the list as drawn.
 */
const withParkedWatchlist = (series: SeriesBase): SeriesBase =>
  series.status?.isWatchlisted && isStarted(series)
    ? { ...series, status: { ...series.status, isWatchlisted: false } }
    : series;

/** What every control draws: the base with the pending changes on top. */
export const applyPending = (
  base: SeriesBase,
  pending: ReadonlyArray<PendingOp>,
): SeriesBase =>
  withParkedWatchlist(
    pending.reduce((current, { op }) => applyOp(current, op), base),
  );

/**
 * The ops that put `codes` back exactly as they are in `prior` (Undo), from
 * `current`: watched ones get their record (date, no-date flag) back, the rest
 * are unmarked, and skipped flags return or go.
 */
export function restoreOps(
  prior: SeriesBase,
  current: SeriesBase,
  codes: ReadonlyArray<EpisodeCode>,
): ReadonlyArray<MarkingOp> {
  const records: Record<EpisodeCode, WatchRecord> = {};
  const unmark: EpisodeCode[] = [];
  for (const code of codes) {
    const record = prior.watched[code];
    if (record) {
      if (current.watched[code] !== record) {
        records[code] = record;
      }
    } else if (current.watched[code]) {
      unmark.push(code);
    }
  }
  const wasSkipped = new Set(prior.skipped);
  const isSkipped = new Set(current.skipped);
  const reskip = codes.filter(
    (code) => wasSkipped.has(code) && !isSkipped.has(code),
  );
  // A restored record clears the skip by itself (a mark always does).
  const unskip = codes.filter(
    (code) => isSkipped.has(code) && !wasSkipped.has(code) && !records[code],
  );
  return [
    ...(Object.keys(records).length > 0
      ? [{ kind: 'mark', records } as const]
      : []),
    ...codesOp('unmark', unmark),
    ...codesOp('skip', reskip),
    ...codesOp('unskip', unskip),
  ];
}

/** The op of one kind for `codes`, or none when there are none */
export const codesOp = (
  kind: 'unmark' | 'skip' | 'unskip',
  codes: ReadonlyArray<EpisodeCode>,
): ReadonlyArray<MarkingOp> => (codes.length > 0 ? [{ codes, kind }] : []);

/** The record a mark with `when` gives an episode (`prior`: its record now) */
export const recordOf = (
  when: MarkWhen,
  now: number,
  prior?: WatchRecord,
): WatchRecord => {
  // a new date for a watched episode keeps where it came from, as the API
  // does (HS Final decision 5); a first mark is made here
  const kept = {
    runtime: prior?.runtime ?? 0,
    ...(prior?.source ? { source: prior.source } : {}),
  };
  switch (when.kind) {
    case 'now':
      return { ...kept, watchedAt: now };
    case 'date':
      return { ...kept, watchedAt: when.watchedAt };
    case 'unknown':
      return { dateUnknown: true as const, ...kept, watchedAt: now };
    case 'release':
      // The server knows the air dates; until it answers keep what's there.
      return prior ?? { runtime: 0, watchedAt: now };
  }
};

/**
 * The one way the library ids change: `seriesIds` put in (`on`) or taken out
 * of `list` (or the stopped ones), kept in the API's ascending order. The
 * same `ids` when nothing changes, so a write that keeps the lists notifies
 * no reader.
 */
export function withMembership(
  ids: LibraryIds,
  list: LibraryList | 'stopped' | 'upToDate',
  seriesIds: ReadonlyArray<number>,
  on: boolean,
): LibraryIds {
  const current = ids[list] ?? [];
  const has = new Set(current);
  if (seriesIds.every((id) => has.has(id) === on)) {
    return ids;
  }
  const change = new Set(seriesIds);
  return {
    ...ids,
    [list]: on
      ? [...new Set([...current, ...seriesIds])].sort((a, b) => a - b)
      : current.filter((id) => !change.has(id)),
  };
}

/**
 * The library ids after a write to a show: its lists and progress decide,
 * by the API's rule (`listStateOf`). Caught up is `watched`, and also its
 * `upToDate` subset while the series runs on (`caughtUpState`). A started
 * show with nothing aired can't be placed: the API leaves its lists as they
 * are, and so does this.
 */
export function libraryAfter(
  ids: LibraryIds,
  seriesId: number,
  series: SeriesBase,
): LibraryIds {
  const progress = seriesProgress(series);
  const placed = !progress.started || progress.aired > 0;
  const lists: ReadonlyArray<readonly [LibraryList | 'upToDate', boolean]> = [
    ['favorites', series.status?.isFavorited === true],
    ...(placed
      ? ([
          // skipped counts as done for Finished
          ['inProgress', progress.started && !progress.isFinished],
          ['watched', progress.isFinished],
          [
            'upToDate',
            progress.isFinished &&
              caughtUpState({ over: series.over }) === 'up-to-date',
          ],
        ] as const)
      : []),
    ['watchlist', series.status?.isWatchlisted === true],
  ];
  return lists.reduce(
    (next, [list, on]) => withMembership(next, list, [seriesId], on),
    ids,
  );
}
