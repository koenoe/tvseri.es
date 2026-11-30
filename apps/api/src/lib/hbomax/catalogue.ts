import { randomUUID } from 'node:crypto';

import { readFailure } from '@/lib/connections/http';
import type { ReadFailure } from '@/lib/connections/reader';
import {
  deleteExistingCacheItems,
  getCacheItem,
  getCacheItems,
  setCacheItem,
  setCacheItemAsOf,
} from '@/lib/db/cache';

/**
 * Every episode and film id in an HBO Max market, the list the markers are
 * asked about: HBO Max has no list of plays, only a playhead per id. About
 * 20,000 ids (740 KB), so it's kept in parts in the cache table, shared by
 * every member of the market (catalogue data isn't personal).
 *
 * The listing pages by first-available date, 20 rows a page and no row past
 * the 10,000th, so a window with too many pages is split in two until each
 * is small. It takes about 1,000 requests, more than one sync step has time
 * for: each step lists pages while it has time, storing its progress after
 * each, then asks for a fresh step (`pending`). The sweep that follows needs a
 * whole step of its own, so a step that listed anything never sweeps. Two
 * members listing at once each list on their own progress (keyed by the
 * builder) and the later list wins, so neither waits on a lock.
 *
 * After the first listing, a refresh lists only what came out since; once a
 * month the whole list is read again, for titles back-dated or withdrawn.
 */

export type CatalogueWindow = Readonly<{
  /** Epoch ms, whole seconds */
  gte: number;
  lt: number;
  type: 'EPISODE' | 'MOVIE';
}>;

export type ListPage = (
  window: CatalogueWindow,
  /** From 1 */
  page: number,
) => Promise<
  | Readonly<{ ids: ReadonlyArray<string>; ok: true; totalPages: number }>
  | ReadFailure
>;

type Head = Readonly<{
  /** When the whole list was last read */
  builtAt: number;
  count: number;
  /** Everything first available before this is listed */
  listedThrough: number;
  parts: ReadonlyArray<string>;
}>;

/** A window still to list, and how far it got */
type Pending = CatalogueWindow &
  Readonly<{
    /** The next page to read (from 1) */
    next?: number;
    /** Its pages, from its first */
    pages?: number;
  }>;

type Build = Readonly<{
  /** The stored head's parts a refresh adds to */
  base: ReadonlyArray<string>;
  /** Ids listed and not yet in a part: fewer than `PART_IDS` once stored */
  buffer: ReadonlyArray<string>;
  builtAt: number;
  count: number;
  id: string;
  parts: ReadonlyArray<string>;
  until: number;
  windows: ReadonlyArray<Pending>;
}>;

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

const TYPES = ['EPISODE', 'MOVIE'] as const;
/** Before the earliest first-available date anyone has seen */
const FLOOR = Date.UTC(1900, 0, 1);
/** A window holding more pages is split */
const WINDOW_PAGES = 100;
/** The listing shows no row past 10,000: 500 pages of 20 */
const LAST_PAGE = 500;
/** A window this narrow isn't split further */
const MIN_SPAN = 60_000;
/** Ids per stored item: about 80 KB, well under DynamoDB's 400 KB */
const PART_IDS = 2000;

/** New titles show up for the nightly sync */
const REFRESH_AFTER = 20 * HOUR;
const REBUILD_AFTER = 30 * DAY;
/** Longer than any head that still points at a part */
const KEEP_SECONDS = (90 * DAY) / 1000;
/** An abandoned listing's progress goes */
const BUILD_SECONDS = (2 * DAY) / 1000;

const headKey = (market: string) => `hbomax:catalogue:${market}`;
const buildKey = (market: string, builder: string) =>
  `${headKey(market)}:build:${builder}`;
const partKey = (market: string, build: Build) =>
  `${headKey(market)}:part:${build.id}:${build.parts.length}`;

const wholeSecond = (at: number) => Math.floor(at / 1000) * 1000;

const windowsBetween = (gte: number, lt: number): CatalogueWindow[] =>
  TYPES.map((type) => ({ gte, lt, type }));

const startBuild = (head: Head | null, now: number): Build => {
  const until = wholeSecond(now);
  const refresh = head !== null && now - head.builtAt < REBUILD_AFTER;
  return {
    base: refresh ? head.parts : [],
    buffer: [],
    builtAt: refresh ? head.builtAt : until,
    count: refresh ? head.count : 0,
    id: randomUUID(),
    parts: [],
    until,
    windows: windowsBetween(refresh ? head.listedThrough : FLOOR, until),
  };
};

const halves = (window: CatalogueWindow): CatalogueWindow[] => {
  const middle = wholeSecond((window.gte + window.lt) / 2);
  return [
    { ...window, lt: middle },
    { ...window, gte: middle },
  ];
};

/**
 * The top window's next page: its ids buffered, or, on a first page with too
 * many pages, the window split in two
 */
const readNext = async (
  build: Build,
  listPage: ListPage,
): Promise<Build | ReadFailure> => {
  const { gte, lt, next = 1, pages, type } = build.windows.at(-1) as Pending;
  const window = { gte, lt, type };
  const rest = build.windows.slice(0, -1);
  const read = await listPage(window, next);
  if (!read.ok) {
    return read;
  }
  if (next === 1 && read.totalPages > WINDOW_PAGES) {
    if (lt - gte > MIN_SPAN) {
      return { ...build, windows: [...rest, ...halves(window)] };
    }
    // Over 10,000 titles first available within one minute: rows would be lost
    if (read.totalPages >= LAST_PAGE) {
      return readFailure('changed');
    }
  }
  const total = pages ?? read.totalPages;
  return {
    ...build,
    buffer: [...build.buffer, ...read.ids],
    count: build.count + read.ids.length,
    windows:
      next >= total
        ? rest
        : [...rest, { ...window, next: next + 1, pages: total }],
  };
};

/** Full parts out of the buffer (all of it at the end), each its own item */
const flush = async (
  market: string,
  build: Build,
  all = false,
): Promise<Build> => {
  let next = build;
  while (next.buffer.length >= PART_IDS || (all && next.buffer.length > 0)) {
    const key = partKey(market, next);
    await setCacheItem(key, next.buffer.slice(0, PART_IDS), {
      ttl: KEEP_SECONDS,
    });
    next = {
      ...next,
      buffer: next.buffer.slice(PART_IDS),
      parts: [...next.parts, key],
    };
  }
  return next;
};

const readHead = async (
  market: string,
  now: number,
): Promise<
  Readonly<{ head: Head | null; ids: ReadonlyArray<string> | null }>
> => {
  const head = (await getCacheItem<Head>(headKey(market))) ?? null;
  if (!head || now - head.builtAt >= REBUILD_AFTER) {
    return { head: null, ids: null };
  }
  const parts = await getCacheItems<ReadonlyArray<string>>(head.parts);
  if (parts.size < new Set(head.parts).size) {
    // A part gone (expired) is a list with holes: list everything again
    return { head: null, ids: null };
  }
  const ids = head.parts.flatMap((key) => parts.get(key) ?? []);
  return {
    head,
    ids: now - head.listedThrough < REFRESH_AFTER ? ids : null,
  };
};

export type PreparedCatalogue =
  | Readonly<{ ids: ReadonlyArray<string>; ok: true }>
  /** Listed some, or out of time: the next step goes on */
  | Readonly<{ ok: true; pending: true }>
  | ReadFailure;

export const prepareCatalogue = async ({
  builder,
  hasTime,
  listPage,
  market,
  now,
}: Readonly<{
  /** Whose listing this is: each builder keeps its own progress */
  builder: string;
  hasTime: () => boolean;
  listPage: ListPage;
  market: string;
  now: number;
}>): Promise<PreparedCatalogue> => {
  const { head, ids } = await readHead(market, now);
  if (ids) {
    return { ids, ok: true };
  }
  const progressKey = buildKey(market, builder);
  let build = (await getCacheItem<Build>(progressKey)) ?? startBuild(head, now);
  // Stored after every page: a step cut short reads no page twice
  while (build.windows.length > 0 && hasTime()) {
    const read = await readNext(build, listPage);
    if ('ok' in read) {
      return read;
    }
    build = await flush(market, read);
    await setCacheItem(progressKey, build, { ttl: BUILD_SECONDS });
  }
  if (build.windows.length > 0) {
    return { ok: true, pending: true };
  }
  if (build.count === 0) {
    // A real market lists thousands: a wrong host or a changed listing
    await deleteExistingCacheItems([progressKey]);
    return readFailure('changed');
  }
  build = await flush(market, build, true);
  // A list read later wins over one read earlier, whoever stores last
  await setCacheItemAsOf<Head>(
    headKey(market),
    {
      builtAt: build.builtAt,
      count: build.count,
      listedThrough: build.until,
      parts: [...build.base, ...build.parts],
    },
    build.until,
    { ttl: KEEP_SECONDS },
  );
  await deleteExistingCacheItems([progressKey]);
  return { ok: true, pending: true };
};
