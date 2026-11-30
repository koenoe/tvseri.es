import { randomUUID } from 'node:crypto';
import { chunk } from '@tvseri.es/utils';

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
 * for: each step lists windows while it has time and stores its progress,
 * then asks for a fresh step (`pending`). The sweep that follows needs a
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

type Build = Readonly<{
  /** The stored head's parts a refresh adds to */
  base: ReadonlyArray<string>;
  builtAt: number;
  count: number;
  id: string;
  parts: ReadonlyArray<string>;
  until: number;
  windows: ReadonlyArray<CatalogueWindow>;
}>;

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

const TYPES = ['EPISODE', 'MOVIE'] as const;
/** Before the earliest first-available date anyone has seen */
const FLOOR = Date.UTC(1900, 0, 1);
/** A window holding more pages is split: a few minutes' reading at most */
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

type WindowRead =
  | Readonly<{ ids: ReadonlyArray<string>; ok: true }>
  | Readonly<{ ok: true; split: ReadonlyArray<CatalogueWindow> }>
  | ReadFailure;

const readWindow = async (
  window: CatalogueWindow,
  listPage: ListPage,
): Promise<WindowRead> => {
  const first = await listPage(window, 1);
  if (!first.ok) {
    return first;
  }
  const { totalPages } = first;
  if (totalPages > WINDOW_PAGES) {
    if (window.lt - window.gte > MIN_SPAN) {
      return { ok: true, split: halves(window) };
    }
    // Over 10,000 titles first available within one minute: rows would be lost
    if (totalPages >= LAST_PAGE) {
      return readFailure('changed');
    }
  }
  const ids = [...first.ids];
  for (let page = 2; page <= totalPages; page++) {
    const read = await listPage(window, page);
    if (!read.ok) {
      return read;
    }
    ids.push(...read.ids);
  }
  return { ids, ok: true };
};

/** Each window's ids as their own parts, then the progress that points at them */
const keepWindow = async (
  market: string,
  build: Build,
  ids: ReadonlyArray<string>,
): Promise<Build> => {
  let next = build;
  for (const part of chunk([...ids], PART_IDS)) {
    const key = partKey(market, next);
    await setCacheItem(key, part, { ttl: KEEP_SECONDS });
    next = { ...next, parts: [...next.parts, key] };
  }
  return { ...next, count: next.count + ids.length };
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
  while (build.windows.length > 0 && hasTime()) {
    const window = build.windows.at(-1) as CatalogueWindow;
    const rest = build.windows.slice(0, -1);
    const read = await readWindow(window, listPage);
    if (!read.ok) {
      return read;
    }
    build =
      'split' in read
        ? { ...build, windows: [...rest, ...read.split] }
        : { ...(await keepWindow(market, build, read.ids)), windows: rest };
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
