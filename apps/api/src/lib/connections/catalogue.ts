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
 * Disney+, Paramount+): only a progress per title, so the history is every
 * title asked about. Thousands of entries, so it's kept in parts in the cache
 * table, shared by every member of the market (catalogue data isn't
 * personal).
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
 *
 * Each title keeps when it was first listed, a rebuild carrying the date
 * over, so a nightly sync can ask only about titles new since a member's
 * last one (./candidates.ts).
 */

/** One request's worth of listing: what it found, and what's left (null: done) */
export type CatalogueStep<Work, Entry> = (
  work: Work,
) => Promise<
  Readonly<{ entries: ReadonlyArray<Entry>; work: Work | null }> | ReadFailure
>;

/** A title, and when the store first listed it (epoch ms; 0: before titles were dated) */
export type Listed<Entry> = Readonly<{ entry: Entry; seen: number }>;

/** As stored: a pair keeps the parts small */
type Stored<Entry> = readonly [Entry, number];

/** Parts stored before titles were dated hold the bare entry: listed long ago */
const listedOf = <Entry>(stored: Stored<Entry> | Entry): Listed<Entry> =>
  Array.isArray(stored) && stored.length === 2 && typeof stored[1] === 'number'
    ? { entry: stored[0] as Entry, seen: stored[1] }
    : { entry: stored as Entry, seen: 0 };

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
  buffer: ReadonlyArray<Stored<Entry>>;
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
/**
 * Between steps' ends, the progress is stored at most this often: a step cut
 * short (a timeout) lists this much again, where storing it after every
 * request rewrote up to a part's worth of entries each time
 */
const CHECKPOINT_MS = 15_000;

/** A listing's dates: HBO Max's windows are asked to the second */
export const wholeSecond = (at: number) => Math.floor(at / 1000) * 1000;

/**
 * A build being listed, with each buffered entry's JSON size beside it
 * (`sizes[i]` is `buffer[i]`'s): measured once, when the entry is listed or
 * the progress read, not on every request
 */
type Listing<Work, Entry> = Readonly<{
  build: Build<Work, Entry>;
  sizes: ReadonlyArray<number>;
}>;

const listingOf = <Work, Entry>(
  build: Build<Work, Entry>,
): Listing<Work, Entry> => ({ build, sizes: build.buffer.map(bytesOf) });

/** The progress item's JSON size, without serialising the buffer again */
const progressBytes = <Work, Entry>({ build, sizes }: Listing<Work, Entry>) =>
  bytesOf({ ...build, buffer: [] }) +
  sizes.reduce((sum, size) => sum + size + 1, 0);

/** Full parts out of the buffer (all of it at the end), each its own item */
const flush = async <Work, Entry>(
  name: string,
  listing: Listing<Work, Entry>,
  all = false,
): Promise<Listing<Work, Entry>> => {
  let { build, sizes } = listing;
  for (;;) {
    let bytes = 0;
    let size = 0;
    for (const length of sizes) {
      if (size > 0 && bytes + length + 1 > PART_BYTES) {
        break;
      }
      bytes += length + 1;
      size += 1;
    }
    const full = size < sizes.length;
    if (size === 0 || (!full && !all)) {
      return { build, sizes };
    }
    const key = `${name}:part:${build.id}:${build.parts.length}`;
    // A part left out is a list with holes: the step fails instead
    if (
      !(await setCacheItem(key, build.buffer.slice(0, size), {
        ttl: KEEP_SECONDS,
      }))
    ) {
      throw new Error(`Catalogue part too large to store: ${key}`);
    }
    build = {
      ...build,
      buffer: build.buffer.slice(size),
      parts: [...build.parts, key],
    };
    sizes = sizes.slice(size);
  }
};

type Freshness = Readonly<{
  /** Past this since the last listing, a refresh lists what's new */
  refreshAfter: number;
  /** Past this since the whole list was read, it's read whole again */
  rebuildAfter: number;
}>;

type ReadHead<Entry> = Readonly<{
  /** The stored head while it's not due a rebuild */
  head: Head | null;
  /** Its titles, also when due a rebuild (null: no whole list stored) */
  listed: ReadonlyArray<Listed<Entry>> | null;
  /** Neither a refresh nor a rebuild is due */
  fresh: boolean;
}>;

const NONE = { fresh: false, head: null, listed: null } as const;

const readHead = async <Entry>(
  name: string,
  now: number,
  { rebuildAfter, refreshAfter }: Freshness,
): Promise<ReadHead<Entry>> => {
  const head = (await getCacheItem<Head>(name)) ?? null;
  if (!head) {
    return NONE;
  }
  const parts = await getCacheItems<ReadonlyArray<Stored<Entry> | Entry>>(
    head.parts,
  );
  if (parts.size < new Set(head.parts).size) {
    // A part gone (expired) is a list with holes: list everything again
    return NONE;
  }
  const listed = head.parts.flatMap((key) =>
    (parts.get(key) ?? []).map((stored) => listedOf<Entry>(stored)),
  );
  // Read even when due a rebuild: the rebuild keeps each title's date
  const rebuild = now - head.builtAt >= rebuildAfter;
  return {
    fresh: !rebuild && now - head.listedThrough < refreshAfter,
    head: rebuild ? null : head,
    listed,
  };
};

export type PreparedCatalogue<Entry> =
  | Readonly<{ entries: ReadonlyArray<Listed<Entry>>; ok: true }>
  /** Listed some, or out of time: the next step goes on */
  | Readonly<{ ok: true; pending: true }>
  | ReadFailure;

export const prepareCatalogue = async <Work, Entry>({
  builder,
  freshness,
  hasTime,
  keyOf,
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
  /** A title's identity across listings: a rebuild keeps its first date by it */
  keyOf: (entry: Entry) => string;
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
    if (shared.fresh && shared.listed) {
      return { entries: shared.listed, ok: true };
    }
  }
  const name = restricted ? `${market}:own:${builder}` : market;
  const { fresh, head, listed } = await readHead<Entry>(name, now, freshness);
  if (fresh && listed) {
    return { entries: listed, ok: true };
  }
  // A refresh lists only titles new by date. A rebuild relists them all, so
  // each keeps the date it was first listed. A first listing (or one over a
  // list with holes) has nothing to tell new from: none of it is
  const firstSeen =
    !head && listed
      ? new Map(listed.map(({ entry, seen }) => [keyOf(entry), seen]))
      : null;
  const seenOf = (entry: Entry, until: number) =>
    head ? until : firstSeen ? (firstSeen.get(keyOf(entry)) ?? until) : 0;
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
  // Stored when a part fills, every CHECKPOINT_MS, and when the step stops
  // (out of time, a failed request): a step cut short lists at most that
  // much again, and never anything twice
  let listing = listingOf(build);
  let storedAt = Date.now();
  let unstored = false;
  const store = async () => {
    if (unstored) {
      // Unstored, the next step would list the same requests again
      if (
        !(await setCacheItem(progressKey, listing.build, {
          ttl: BUILD_SECONDS,
        }))
      ) {
        throw new Error(`Catalogue progress too large to store: ${name}`);
      }
      storedAt = Date.now();
      unstored = false;
    }
  };
  while (listing.build.work !== null && hasTime()) {
    const read = await step(listing.build.work);
    if ('ok' in read) {
      await store();
      return read;
    }
    const { until } = listing.build;
    const listed = read.entries.map(
      (entry): Stored<Entry> => [entry, seenOf(entry, until)],
    );
    const parts = listing.build.parts.length;
    listing = await flush(name, {
      build: {
        ...listing.build,
        buffer: [...listing.build.buffer, ...listed],
        count: listing.build.count + read.entries.length,
        work: read.work,
      },
      sizes: [...listing.sizes, ...listed.map(bytesOf)],
    });
    if (progressBytes(listing) > PROGRESS_BYTES) {
      listing = await flush(name, listing, true);
    }
    unstored = true;
    if (
      listing.build.parts.length > parts ||
      Date.now() - storedAt >= CHECKPOINT_MS
    ) {
      await store();
    }
  }
  if (listing.build.work !== null) {
    await store();
    return { ok: true, pending: true };
  }
  if (listing.build.count === 0) {
    // A real market lists thousands: a wrong host or a changed listing
    await deleteExistingCacheItems([progressKey]);
    return readFailure('changed');
  }
  build = (await flush(name, listing, true)).build;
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
