import { newestFirst } from './plays';
import type {
  HistoryEntry,
  HistorySession,
  PageCursor,
  ReadFailure,
  ReadPageOptions,
  ShowPlayed,
} from './reader';

/**
 * Pages of a history built whole in each sync step (HBO Max's, Disney+'s and
 * Paramount+'s sweeps, Apple TV+'s plays past its shelf). The list is built again in the
 * next step, so a page starts after the last play handed out, not at a
 * position: a play gone or added meanwhile shifts nothing else.
 */

type Keyed = Readonly<{ key: string; watchedAt: number }>;

const AFTER = /^(\d+):(.+)$/;

/** A cursor's token: `<date>:<key>` of the last play handed out */
const afterToken = ({ key, watchedAt }: Keyed): string => `${watchedAt}:${key}`;

/** Null for a token that names no play: read from the top */
export const afterOf = (token: string): Keyed | null => {
  const after = AFTER.exec(token);
  return after?.[1] && after[2]
    ? { key: after[2], watchedAt: Number(after[1]) }
    : null;
};

/** The `size` plays after `after` in a newest-first list (from the top when null) */
const sliceAfter = <T extends Keyed>(
  list: ReadonlyArray<T>,
  after: Keyed | null,
  size: number,
): Readonly<{ items: ReadonlyArray<T>; more: boolean; start: number }> => {
  const found = after
    ? list.findIndex((item) => newestFirst(item, after) > 0)
    : 0;
  const start = found === -1 ? list.length : found;
  return {
    items: list.slice(start, start + size),
    more: start + size < list.length,
    start,
  };
};

type Swept<Item> = Readonly<{
  /** Titles whose lookups answered in the sweep (`HistoryPage.answered`) */
  answered?: ReadonlyArray<string>;
  /** Answers out of shape: counted once, on the run's first page */
  invalid: number;
  /** Newest first (`newestFirst`) */
  items: ReadonlyArray<Item>;
  ok: true;
  /** The sweep's shows with plays (`HistoryPage.shows`) */
  shows?: ReadonlyArray<ShowPlayed>;
}>;

export type SweepRead<Item> =
  | Swept<Item>
  /**
   * Out of time. `listed`: it got further (the catalogue's listing is
   * stored). `stalled`: nothing kept, the next step starts it over.
   */
  | Readonly<{ ok: true; pending: 'listed' | 'stalled' }>
  | ReadFailure;

/** Where a walk that hasn't started reads from: the top */
export const TOP = 'top';

const always = () => true;

export const sweptPages = <Item extends Keyed>({
  entriesOf,
  pageSize,
  sweep,
}: Readonly<{
  /**
   * A page's entries; `firstIndex` is its first play's place in the list.
   * The page's cut-off and titles to read past, for a reader that names its
   * plays page by page (a play before the cut-off needs no name)
   */
  entriesOf: (
    items: ReadonlyArray<Item>,
    firstIndex: number,
    options: Pick<ReadPageOptions, 'readPast' | 'stopBefore'>,
  ) => Promise<
    | Readonly<{
        /** Titles whose lookups for the page answered (`HistoryPage.answered`) */
        answered?: ReadonlyArray<string>;
        entries: ReadonlyArray<HistoryEntry>;
        ok: true;
      }>
    | ReadFailure
  >;
  pageSize: number;
  /**
   * Once per step: every page of the step reads the same list. `readPast`:
   * titles busy on too many runs, left out when busy again
   */
  sweep: (
    hasTime: () => boolean,
    readPast: ReadonlySet<string>,
  ) => Promise<SweepRead<Item>>;
}>): HistorySession['readPage'] => {
  let swept: Swept<Item> | null = null;
  return async (
    page,
    { from, hasTime = always, readPast = new Set<string>(), stopBefore } = {
      hasTime: always,
    },
  ) => {
    if (from === null && page > 0) {
      return { next: null, ok: true, page: { entries: [], invalid: 0 } };
    }
    if (!swept) {
      const read = await sweep(hasTime, readPast);
      if (!read.ok) {
        return read;
      }
      if ('pending' in read) {
        return {
          ok: true,
          ...(read.pending === 'stalled' && { stalled: true }),
          walking: from ?? { page, token: TOP },
        };
      }
      swept = read;
    }
    const after = from ? afterOf(from.token) : null;
    const { items, more, start } = sliceAfter(swept.items, after, pageSize);
    const last = items.at(-1);
    const next: PageCursor | null =
      more && last ? { page: page + 1, token: afterToken(last) } : null;
    const invalid = page === 0 ? swept.invalid : 0;
    // The whole sweep's, on every page
    const sweptAlong = {
      ...(swept.answered?.length && { answered: swept.answered }),
      ...(swept.shows?.length && { shows: swept.shows }),
    };
    if (items.length === 0) {
      return {
        next,
        ok: true,
        page: { ...sweptAlong, entries: [], invalid, more },
      };
    }
    const read = await entriesOf(items, start, { readPast, stopBefore });
    if (!read.ok) {
      return read;
    }
    const answered = [...(swept.answered ?? []), ...(read.answered ?? [])];
    return {
      next,
      ok: true,
      page: {
        ...sweptAlong,
        ...(answered.length > 0 && { answered }),
        entries: read.entries,
        invalid,
        more,
      },
    };
  };
};
