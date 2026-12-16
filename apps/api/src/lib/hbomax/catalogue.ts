import { DAY_MS } from '@tvseri.es/utils';
import {
  type CatalogueStep,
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
 * show by `prepareShows`; so a nightly sync can ask about a member's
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

const HOUR = DAY_MS / 24;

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
  rebuildAfter: 30 * DAY_MS,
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

/**
 * The show types that carry seasons (verified 15 Dec 2026: `SERIES` and
 * `MINISERIES` carry `relationships.seasons`; `MOVIE` and `STANDALONE` do not)
 */
export type ShowType = 'MINISERIES' | 'SERIES';
/** Stack order (`pending.at(-1)` runs first): `SERIES` first so a shape change fails on request 1 */
const SHOW_TYPES: ReadonlyArray<ShowType> = ['MINISERIES', 'SERIES'];

export type CatalogueShow = Readonly<{
  id: string;
  name: string;
  seasons: ReadonlyArray<string>;
}>;

export type ListShowsPage = (
  showType: ShowType,
  /** From 1 */
  page: number,
) => Promise<
  | Readonly<{
      ok: true;
      shows: ReadonlyArray<CatalogueShow>;
      totalPages: number;
    }>
  | ReadFailure
>;

type PendingShows = Readonly<{
  next?: number;
  pages?: number;
  type: ShowType;
}>;

const SHOWS_FRESHNESS = {
  /** `/content/shows` has no date filter: rebuilt whole once a day, shared across the market */
  rebuildAfter: 20 * HOUR,
  refreshAfter: 20 * HOUR,
};

const readNextShows =
  (
    listShowsPage: ListShowsPage,
  ): CatalogueStep<ReadonlyArray<PendingShows>, CatalogueShow> =>
  async (pending) => {
    const { next = 1, pages, type } = pending.at(-1) as PendingShows;
    const rest = pending.slice(0, -1);
    const read = await listShowsPage(type, next);
    if (!read.ok) {
      return read;
    }
    if (next === 1 && read.totalPages >= LAST_PAGE) {
      return readFailure('changed');
    }
    const total = pages ?? read.totalPages;
    const left =
      next >= total ? rest : [...rest, { next: next + 1, pages: total, type }];
    return { entries: read.shows, work: left.length > 0 ? left : null };
  };

/**
 * Every series and miniseries in the market, with its name and season ids,
 * listed once a day from `/content/shows?filter[showType]=...`. Places
 * season-only episodes into their shows AND names every show for watchlist
 * matching in one shared pass.
 */
export const prepareShows = async ({
  builder,
  hasTime,
  kids,
  listShowsPage,
  market,
  now,
}: Readonly<{
  builder: string;
  hasTime: () => boolean;
  kids: boolean;
  listShowsPage: ListShowsPage;
  market: string;
  now: number;
}>): Promise<
  | Readonly<{ ok: true; shows: ReadonlyArray<CatalogueShow> }>
  | Readonly<{ ok: true; pending: true }>
  | ReadFailure
> => {
  const prepared = await prepareStored<
    ReadonlyArray<PendingShows>,
    CatalogueShow
  >({
    builder,
    freshness: SHOWS_FRESHNESS,
    hasTime,
    keyOf: ({ id }) => id,
    name: `hbomax:series:${market}`,
    now,
    restricted: kids,
    start: () => SHOW_TYPES.map((type) => ({ type })),
    step: readNextShows(listShowsPage),
  });
  return prepared.ok && 'entries' in prepared
    ? { ok: true, shows: prepared.entries.map(({ entry }) => entry) }
    : prepared;
};
