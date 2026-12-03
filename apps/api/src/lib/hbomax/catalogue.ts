import {
  type CatalogueStep,
  DAY,
  type Listed,
  prepareCatalogue as prepareStored,
  wholeSecond,
} from '@/lib/connections/catalogue';
import { readFailure } from '@/lib/connections/http';
import type { ReadFailure } from '@/lib/connections/reader';

/**
 * Every episode and film id in an HBO Max market, the list the markers are
 * asked about: about 20,000 ids, kept in the shared catalogue store
 * (../connections/catalogue.ts). An episode keeps its show, or since
 * 3 Dec 2026, when the listing links only that, its season, placed in its
 * show by `prepareSeasonShows`; so a nightly sync can ask about a member's
 * shows whole (../connections/candidates.ts).
 *
 * The listing pages by first-available date, 20 rows a page and no row past
 * the 10,000th, so a window with too many pages is split in two until each
 * is small. It takes about 1,000 requests over several steps.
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

/**
 * An episode or film as listed: an episode names its show, or else its
 * season (the listing's links since 3 Dec 2026)
 */
export type CatalogueVideo = Readonly<{
  id: string;
  season?: string;
  show?: string;
}>;

export type ListPage = (
  window: CatalogueWindow,
  /** From 1 */
  page: number,
) => Promise<
  | Readonly<{
      ok: true;
      totalPages: number;
      videos: ReadonlyArray<CatalogueVideo>;
    }>
  | ReadFailure
>;

/** A window still to list, and how far it got */
type Pending = CatalogueWindow &
  Readonly<{
    /** The next page to read (from 1) */
    next?: number;
    /** Its pages, from its first */
    pages?: number;
  }>;

const HOUR = DAY / 24;

const TYPES = ['EPISODE', 'MOVIE'] as const;
/** Before the earliest first-available date anyone has seen */
const FLOOR = Date.UTC(1900, 0, 1);
/** A window holding more pages is split */
const WINDOW_PAGES = 100;
/** The listing shows no row past 10,000: 500 pages of 20 */
const LAST_PAGE = 500;
/** A window this narrow isn't split further */
const MIN_SPAN = 60_000;

const FRESHNESS = {
  rebuildAfter: 30 * DAY,
  /** New titles show up for the nightly sync */
  refreshAfter: 20 * HOUR,
};

const windowsBetween = (gte: number, lt: number): Pending[] =>
  TYPES.map((type) => ({ gte, lt, type }));

const halves = (window: CatalogueWindow): CatalogueWindow[] => {
  const middle = wholeSecond((window.gte + window.lt) / 2);
  return [
    { ...window, lt: middle },
    { ...window, gte: middle },
  ];
};

/**
 * The top window's next page: its ids, or, on a first page with too many
 * pages, the window split in two
 */
const readNext =
  (listPage: ListPage): CatalogueStep<ReadonlyArray<Pending>, CatalogueVideo> =>
  async (windows) => {
    const { gte, lt, next = 1, pages, type } = windows.at(-1) as Pending;
    const window = { gte, lt, type };
    const rest = windows.slice(0, -1);
    const read = await listPage(window, next);
    if (!read.ok) {
      return read;
    }
    if (next === 1 && read.totalPages > WINDOW_PAGES) {
      if (lt - gte > MIN_SPAN) {
        return { entries: [], work: [...rest, ...halves(window)] };
      }
      // Over 10,000 titles first available within one minute: rows would be lost
      if (read.totalPages >= LAST_PAGE) {
        return readFailure('changed');
      }
    }
    const total = pages ?? read.totalPages;
    const left =
      next >= total
        ? rest
        : [...rest, { ...window, next: next + 1, pages: total }];
    return { entries: read.videos, work: left.length > 0 ? left : null };
  };

export type PreparedCatalogue =
  | Readonly<{ ok: true; videos: ReadonlyArray<Listed<CatalogueVideo>> }>
  /** Listed some, or out of time: the next step goes on */
  | Readonly<{ ok: true; pending: true }>
  | ReadFailure;

export const prepareCatalogue = async ({
  builder,
  hasTime,
  kids,
  listPage,
  market,
  now,
}: Readonly<{
  /** Whose listing this is: each builder keeps its own progress */
  builder: string;
  hasTime: () => boolean;
  /** A kids profile lists fewer titles than the market's */
  kids: boolean;
  listPage: ListPage;
  market: string;
  now: number;
}>): Promise<PreparedCatalogue> => {
  const prepared = await prepareStored<ReadonlyArray<Pending>, CatalogueVideo>({
    builder,
    freshness: FRESHNESS,
    hasTime,
    keyOf: ({ id }) => id,
    // Not `hbomax:videos:`, listed when the episodes linked only their
    // season and kept as bare ids: those expire, as `hbomax:catalogue:` did
    name: `hbomax:titles:${market}`,
    now,
    restricted: kids,
    start: (from, until) => windowsBetween(from ?? FLOOR, until),
    step: readNext(listPage),
  });
  return prepared.ok && 'entries' in prepared
    ? { ok: true, videos: prepared.entries }
    : prepared;
};

/** Ids a request: the most `filter[id]` takes in one page */
const LOOKED_UP_AT_ONCE = 20;

/** Ids to values, for the ids asked: an id it doesn't know is absent */
export type Lookup = (
  ids: ReadonlyArray<string>,
) => Promise<
  Readonly<{ found: ReadonlyMap<string, string>; ok: true }> | ReadFailure
>;

type Prepared<Entry> =
  | Readonly<{ entries: ReadonlyArray<Entry>; ok: true }>
  /** Looked some up, or out of time: the next step goes on */
  | Readonly<{ ok: true; pending: true }>
  | ReadFailure;

/**
 * What the market's video list points at, looked up 20 a request and shared
 * like the list: the first build looks up every id, a refresh only those of
 * the videos listed since
 */
const prepareLookup = async <Entry extends Readonly<{ id: string }>>({
  builder,
  entryOf,
  hasTime,
  idsOf,
  kids,
  lookup,
  name,
  now,
}: Readonly<{
  builder: string;
  entryOf: (id: string, value: string) => Entry;
  hasTime: () => boolean;
  /** The ids to look up: all, or from the videos listed since `from` */
  idsOf: (from: number | null) => ReadonlyArray<string>;
  kids: boolean;
  lookup: Lookup;
  name: string;
  now: number;
}>): Promise<Prepared<Entry>> => {
  const prepared = await prepareStored<ReadonlyArray<string>, Entry>({
    builder,
    freshness: FRESHNESS,
    hasTime,
    keyOf: ({ id }) => id,
    name,
    now,
    restricted: kids,
    start: (from) => [...new Set(idsOf(from))],
    step: async (ids) => {
      const batch = ids.slice(0, LOOKED_UP_AT_ONCE);
      const rest = ids.slice(LOOKED_UP_AT_ONCE);
      const read = batch.length > 0 ? await lookup(batch) : null;
      if (read && !read.ok) {
        return read;
      }
      return {
        entries: [...(read?.found ?? [])].map(([id, value]) =>
          entryOf(id, value),
        ),
        work: rest.length > 0 ? rest : null,
      };
    },
  });
  return prepared.ok && 'entries' in prepared
    ? { entries: prepared.entries.map(({ entry }) => entry), ok: true }
    : prepared;
};

type Shared = Readonly<{
  /** Whose listing this is: each builder keeps its own progress */
  builder: string;
  hasTime: () => boolean;
  kids: boolean;
  market: string;
  now: number;
  /** The market's video list (`prepareCatalogue`) */
  videos: ReadonlyArray<Listed<CatalogueVideo>>;
}>;

const since = (from: number | null, seen: number) =>
  from === null || seen >= from;

/**
 * Each season's show, for the episodes that link only their season: asked
 * of one episode of each (`placeSeasons`). Season id to show id.
 */
export const prepareSeasonShows = async ({
  placeSeasons,
  videos,
  ...shared
}: Shared &
  Readonly<{
    /** Episode ids to their shows */
    placeSeasons: Lookup;
  }>): Promise<
  | Readonly<{ ok: true; shows: ReadonlyMap<string, string> }>
  | Readonly<{ ok: true; pending: true }>
  | ReadFailure
> => {
  const seasonOf = new Map(
    videos.flatMap(({ entry }) =>
      entry.season ? [[entry.id, entry.season] as const] : [],
    ),
  );
  const prepared = await prepareLookup({
    ...shared,
    // The episode asked stands for its season
    entryOf: (episode, show) => ({
      id: seasonOf.get(episode) ?? episode,
      show,
    }),
    idsOf: (from) => {
      const episodes = new Map<string, string>();
      for (const { entry, seen } of videos) {
        if (entry.season && !episodes.has(entry.season) && since(from, seen)) {
          episodes.set(entry.season, entry.id);
        }
      }
      return [...episodes.values()];
    },
    lookup: placeSeasons,
    name: `hbomax:seasons:${shared.market}`,
  });
  return prepared.ok && 'entries' in prepared
    ? {
        ok: true,
        shows: new Map(prepared.entries.map(({ id, show }) => [id, show])),
      }
    : prepared;
};

/** A show of the market, by its name on HBO Max */
export type CatalogueShow = Readonly<{ id: string; name: string }>;

/**
 * The market's shows by name, for a night that asks about the shows on a
 * member's watchlist and In progress: HBO Max carries no TMDB or IMDb id,
 * so only a name can place them. The shows the video list names (each
 * video placed in its show already), named by `/content/shows`.
 */
export const prepareShowNames = async ({
  nameShows,
  videos,
  ...shared
}: Shared & Readonly<{ nameShows: Lookup }>): Promise<
  | Readonly<{ ok: true; shows: ReadonlyArray<CatalogueShow> }>
  | Readonly<{ ok: true; pending: true }>
  | ReadFailure
> => {
  const prepared = await prepareLookup({
    ...shared,
    entryOf: (id, name): CatalogueShow => ({ id, name }),
    idsOf: (from) =>
      videos.flatMap(({ entry, seen }) =>
        entry.show && since(from, seen) ? [entry.show] : [],
      ),
    lookup: nameShows,
    name: `hbomax:shows:${shared.market}`,
  });
  return prepared.ok && 'entries' in prepared
    ? { ok: true, shows: prepared.entries }
    : prepared;
};
