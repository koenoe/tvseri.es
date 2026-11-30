import { appleTvRow } from '@tvseri.es/import';

import { type HistoryEntry, isPastCutoff } from '@/lib/connections/reader';

import type { Flags, PlayEvent, ShelfItem, ShowEpisode } from './uts';

/**
 * The rules that turn Apple's state into history entries, apart from the
 * requests. Apple keeps one play event per episode, the last: a rewatch, a
 * reopening and a hand mark each overwrite the date it was finished.
 *
 * - Only Apple TV+'s own channel counts. The TV app also lists plays other
 *   apps report (BBC iPlayer, Prime Video), which their own syncs write; the
 *   app that reported a play (`bundleId`) is no guide, as Apple's own apps
 *   report under several.
 * - Finished is `isWatched`. A watched episode whose last play is unfinished
 *   was reopened after it was finished: its play event dates the reopening.
 * - A hand mark is dated when it was marked.
 */

/** Apple TV+'s channel: its plays, from whichever Apple app reported them */
const APPLE_TV_PLUS = 'tvs.sbd.4000';

/** Marked watched by hand in Apple's apps */
const MARKED = 'uwl-cache-builder';

const isAppleTvPlus = (event: PlayEvent) => event.channelId === APPLE_TV_PLUS;

const isMarked = (event: PlayEvent) =>
  event.bundleId?.startsWith(MARKED) ?? false;

/** When it was finished, if its last event says so: any channel's */
const finishedAt = (flags: Flags | undefined): number | null =>
  flags?.isWatched && flags.lastPlayEvent?.isDone
    ? flags.lastPlayEvent.occurredAt
    : null;

type ShelfEntry = Readonly<{ entry: HistoryEntry; item: ShelfItem }>;

const entryOf = (
  item: ShelfItem,
  event: PlayEvent,
  watchedAt: number,
  index: number,
): HistoryEntry => {
  const row =
    item.type === 'Episode' ? appleTvRow(item, index, watchedAt) : null;
  return {
    key: item.id,
    ...(isMarked(event) && { marked: true as const }),
    row,
    watchedAt,
  };
};

/**
 * The shelf lists plays by when each was finished and keeps that slot when
 * the episode is reopened later, so a reopened one was finished between its
 * neighbours: dated by the play after it (or its reopening, if earlier),
 * else by the play before it. The neighbours are on the same page, any
 * channel's; with neither, nothing dates it and it is left out. Both
 * choices keep the page newest first.
 */
const reopenedAt = (
  at: number,
  finished: ReadonlyArray<number | null>,
  reopened: number,
): number | null => {
  const after = finished
    .slice(0, at)
    .filter((date): date is number => date !== null)
    .at(-1);
  if (after !== undefined) {
    return Math.min(after, reopened);
  }
  return finished.slice(at + 1).find((date) => date !== null) ?? null;
};

/**
 * One shelf page's Apple TV+ entries, newest first. `undated`: items without
 * flags, or watched with no play to date them, left out.
 */
export const shelfEntries = (
  items: ReadonlyArray<ShelfItem>,
  flags: ReadonlyMap<string, Flags>,
  firstIndex: number,
): Readonly<{ entries: ReadonlyArray<ShelfEntry>; undated: number }> => {
  const finished = items.map((item) => finishedAt(flags.get(item.id)));
  const entries: ShelfEntry[] = [];
  let undated = 0;
  items.forEach((item, at) => {
    const own = flags.get(item.id);
    if (!own) {
      undated += 1;
      return;
    }
    if (!own.isWatched) {
      return;
    }
    const event = own.lastPlayEvent;
    if (!event) {
      undated += 1;
      return;
    }
    if (!isAppleTvPlus(event)) {
      return;
    }
    const watchedAt = event.isDone
      ? event.occurredAt
      : reopenedAt(at, finished, event.occurredAt);
    if (watchedAt !== null) {
      entries.push({
        entry: entryOf(item, event, watchedAt, firstIndex + at),
        item,
      });
    }
  });
  return { entries, undated };
};

/**
 * The shelf lists every app's plays by when each was finished, so one of
 * any app's finished before the sync's cut-off puts every later page past
 * it too. Unless the page's own entries already pass it, that play is
 * handed out (without a row, at the page's end) to end the run here
 * rather than read on through other apps' pages; null when none passes.
 */
export const cutoffEntry = (
  items: ReadonlyArray<ShelfItem>,
  flags: ReadonlyMap<string, Flags>,
  entries: ReadonlyArray<HistoryEntry>,
  stopBefore: number | null | undefined,
): HistoryEntry | null => {
  if (entries.some(({ watchedAt }) => isPastCutoff(watchedAt, stopBefore))) {
    return null;
  }
  for (const item of items) {
    const watchedAt = finishedAt(flags.get(item.id));
    if (watchedAt !== null && isPastCutoff(watchedAt, stopBefore)) {
      return { key: item.id, row: null, watchedAt };
    }
  }
  return null;
};

/**
 * A show's finished Apple TV+ episodes off the shelf (`onShelf` holds the
 * shelf's ids: those came from it already). A reopened one has no
 * neighbours here to date it, so it is left out.
 */
export const pastEntries = (
  episodes: ReadonlyArray<ShowEpisode>,
  onShelf: ReadonlySet<string>,
): ReadonlyArray<HistoryEntry> =>
  episodes.flatMap((episode): HistoryEntry[] => {
    const event = episode.playEvents.find(isAppleTvPlus);
    if (!episode.isWatched || !event?.isDone || onShelf.has(episode.id)) {
      return [];
    }
    return [
      {
        key: episode.id,
        ...(isMarked(event) && { marked: true as const }),
        row: appleTvRow(episode, 0, event.occurredAt),
        watchedAt: event.occurredAt,
      },
    ];
  });

/** Shows with an Apple TV+ play on the shelf: the only ones worth reading */
export const appleTvShowsOf = (
  items: ReadonlyArray<ShelfItem>,
  flags: ReadonlyMap<string, Flags>,
): ReadonlyArray<string> => [
  ...new Set(
    items.flatMap((item) => {
      const event = flags.get(item.id)?.lastPlayEvent;
      return item.type === 'Episode' && event && isAppleTvPlus(event)
        ? [item.showId]
        : [];
    }),
  ),
];
