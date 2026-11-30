import { randomUUID } from 'node:crypto';

import {
  deleteExistingCacheItems,
  getCacheItem,
  getCacheItems,
  setCacheItem,
  setCacheItemAsOf,
} from '@/lib/db/cache';

import { readFailure } from './http';
import type { ReadFailure } from './reader';

/**
 * A service's whole catalogue, for a service with no list of plays (HBO Max,
 * Disney+): only a progress per title, so the history is every title asked
 * about. Thousands of entries, so it's kept in parts in the cache table,
 * shared by every member of the market (catalogue data isn't personal).
 *
 * Listing takes hundreds to a thousand requests, more than one sync step has
 * time for: each step lists while it has time, storing its progress after
 * each request, then asks for a fresh step (`pending`). The sweep that follows
 * needs a whole step of its own, so a step that listed anything never sweeps.
 * Two members listing at once each list on their own progress (keyed by the
 * builder) and the later list wins, so neither waits on a lock.
 *
 * How a service lists is its own `Work`: plain JSON, stored with the
 * progress. A refresh lists only what's new on top of the stored parts
 * (HBO Max, by date); a service that can't tell what's new rebuilds instead.
 */

/** One request's worth of listing: what it found, and what's left (null: done) */
export type CatalogueStep<Work, Entry> = (
  work: Work,
) => Promise<
  Readonly<{ entries: ReadonlyArray<Entry>; work: Work | null }> | ReadFailure
>;

type Head = Readonly<{
  /** When the whole list was last read */
  builtAt: number;
  count: number;
  /** Everything up to this was listed: where a refresh starts */
  listedThrough: number;
  parts: ReadonlyArray<string>;
}>;

type Build<Work, Entry> = Readonly<{
  /** The stored head's parts a refresh adds to */
  base: ReadonlyArray<string>;
  /** Entries listed and not yet in a part: less than a part once stored */
  buffer: ReadonlyArray<Entry>;
  builtAt: number;
  count: number;
  id: string;
  parts: ReadonlyArray<string>;
  until: number;
  /** Null once listed */
  work: Work | null;
}>;

export const DAY = 86_400_000;

/**
 * A part's JSON in UTF-8 bytes (DynamoDB's 400 KB limit counts bytes): well
 * under, and the leftover buffer stored with the progress stays below one part
 */
const PART_BYTES = 96 * 1024;
/**
 * The progress item (its buffer and the listing's own work, which Disney+'s
 * queued pages make large): past this the buffer goes to a part early, so
 * the item keeps a margin under 400 KB
 */
const PROGRESS_BYTES = 256 * 1024;

const bytesOf = (value: unknown) => Buffer.byteLength(JSON.stringify(value));
/** Longer than any head that still points at a part */
const KEEP_SECONDS = (90 * DAY) / 1000;
/** An abandoned listing's progress goes */
const BUILD_SECONDS = (2 * DAY) / 1000;

/** A listing's dates: HBO Max's windows are asked to the second */
export const wholeSecond = (at: number) => Math.floor(at / 1000) * 1000;

/** Full parts out of the buffer (all of it at the end), each its own item */
const flush = async <Work, Entry>(
  name: string,
  build: Build<Work, Entry>,
  all = false,
): Promise<Build<Work, Entry>> => {
  let next = build;
  for (;;) {
    let bytes = 0;
    let size = 0;
    for (const entry of next.buffer) {
      const length = bytesOf(entry) + 1;
      if (size > 0 && bytes + length > PART_BYTES) {
        break;
      }
      bytes += length;
      size += 1;
    }
    const full = size < next.buffer.length;
    if (size === 0 || (!full && !all)) {
      return next;
    }
    const key = `${name}:part:${next.id}:${next.parts.length}`;
    await setCacheItem(key, next.buffer.slice(0, size), { ttl: KEEP_SECONDS });
    next = {
      ...next,
      buffer: next.buffer.slice(size),
      parts: [...next.parts, key],
    };
  }
};

type Freshness = Readonly<{
  /** Past this since the last listing, a refresh lists what's new */
  refreshAfter: number;
  /** Past this since the whole list was read, it's read whole again */
  rebuildAfter: number;
}>;

const readHead = async <Entry>(
  name: string,
  now: number,
  { rebuildAfter, refreshAfter }: Freshness,
): Promise<
  Readonly<{ entries: ReadonlyArray<Entry> | null; head: Head | null }>
> => {
  const head = (await getCacheItem<Head>(name)) ?? null;
  if (!head || now - head.builtAt >= rebuildAfter) {
    return { entries: null, head: null };
  }
  const parts = await getCacheItems<ReadonlyArray<Entry>>(head.parts);
  if (parts.size < new Set(head.parts).size) {
    // A part gone (expired) is a list with holes: list everything again
    return { entries: null, head: null };
  }
  const entries = head.parts.flatMap((key) => parts.get(key) ?? []);
  return {
    entries: now - head.listedThrough < refreshAfter ? entries : null,
    head,
  };
};

export type PreparedCatalogue<Entry> =
  | Readonly<{ entries: ReadonlyArray<Entry>; ok: true }>
  /** Listed some, or out of time: the next step goes on */
  | Readonly<{ ok: true; pending: true }>
  | ReadFailure;

export const prepareCatalogue = async <Work, Entry>({
  builder,
  freshness,
  hasTime,
  name: market,
  now,
  restricted,
  start,
  step,
}: Readonly<{
  /** Whose listing this is: each builder keeps its own progress */
  builder: string;
  freshness: Freshness;
  hasTime: () => boolean;
  /** The cache key of the catalogue's head: the service and its market */
  name: string;
  now: number;
  /**
   * A kids profile, which lists fewer titles: it reads the market's list
   * while there is one (due a refresh or not) and otherwise builds its own,
   * so it never shrinks every member's
   */
  restricted: boolean;
  /** A listing's first work: from `listedThrough` for a refresh, null for all */
  start: (from: number | null, until: number) => Work;
  step: CatalogueStep<Work, Entry>;
}>): Promise<PreparedCatalogue<Entry>> => {
  if (restricted) {
    const shared = await readHead<Entry>(market, now, {
      ...freshness,
      refreshAfter: freshness.rebuildAfter,
    });
    if (shared.entries) {
      return { entries: shared.entries, ok: true };
    }
  }
  const name = restricted ? `${market}:own:${builder}` : market;
  const { entries, head } = await readHead<Entry>(name, now, freshness);
  if (entries) {
    return { entries, ok: true };
  }
  const progressKey = `${name}:build:${builder}`;
  const stored = (await getCacheItem<Build<Work, Entry>>(progressKey)) ?? null;
  // Progress stored before this store was shared has no `work`: list anew
  let build = stored && 'work' in stored ? stored : null;
  if (!build) {
    const until = wholeSecond(now);
    build = {
      base: head ? head.parts : [],
      buffer: [],
      builtAt: head ? head.builtAt : until,
      count: head ? head.count : 0,
      id: randomUUID(),
      parts: [],
      until,
      work: start(head ? head.listedThrough : null, until),
    };
  }
  // Stored after every request: a step cut short reads nothing twice
  while (build.work !== null && hasTime()) {
    const read = await step(build.work);
    if ('ok' in read) {
      return read;
    }
    build = await flush(name, {
      ...build,
      buffer: [...build.buffer, ...read.entries],
      count: build.count + read.entries.length,
      work: read.work,
    });
    if (bytesOf(build) > PROGRESS_BYTES) {
      build = await flush(name, build, true);
    }
    await setCacheItem(progressKey, build, { ttl: BUILD_SECONDS });
  }
  if (build.work !== null) {
    return { ok: true, pending: true };
  }
  if (build.count === 0) {
    // A real market lists thousands: a wrong host or a changed listing
    await deleteExistingCacheItems([progressKey]);
    return readFailure('changed');
  }
  build = await flush(name, build, true);
  // A list read later wins over one read earlier, whoever stores last
  await setCacheItemAsOf<Head>(
    name,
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
