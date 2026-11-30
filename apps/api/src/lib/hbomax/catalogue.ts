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
 * (../connections/catalogue.ts). An episode keeps its show, so a nightly
 * sync can ask about a member's shows whole (../connections/candidates.ts).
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

/** An episode or film as listed; an episode names its show */
export type CatalogueVideo = Readonly<{ id: string; show?: string }>;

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
    // Not `hbomax:catalogue:`, whose bare ids name no show: those expire
    name: `hbomax:videos:${market}`,
    now,
    restricted: kids,
    start: (from, until) => windowsBetween(from ?? FLOOR, until),
    step: readNext(listPage),
  });
  return prepared.ok && 'entries' in prepared
    ? { ok: true, videos: prepared.entries }
    : prepared;
};

/** A show of the market, by its name on HBO Max */
export type CatalogueShow = Readonly<{ id: string; name: string }>;

/** Shows a request names: the most `/content/shows` takes in one page */
const SHOWS_A_REQUEST = 20;

export type NameShows = (
  ids: ReadonlyArray<string>,
) => Promise<
  Readonly<{ names: ReadonlyMap<string, string>; ok: true }> | ReadFailure
>;

export type PreparedShows =
  | Readonly<{ ok: true; shows: ReadonlyArray<CatalogueShow> }>
  /** Named some, or out of time: the next step goes on */
  | Readonly<{ ok: true; pending: true }>
  | ReadFailure;

/**
 * The market's shows by name, for a night that asks about the shows on a
 * member's watchlist and In progress: HBO Max carries no TMDB or IMDb id,
 * so only a name can place them. The shows the video list names, named 20 a
 * request and shared like it; a refresh names the shows of the videos
 * listed since.
 */
export const prepareShowNames = async ({
  builder,
  hasTime,
  kids,
  market,
  nameShows,
  now,
  videos,
}: Readonly<{
  builder: string;
  hasTime: () => boolean;
  kids: boolean;
  market: string;
  nameShows: NameShows;
  now: number;
  /** The market's video list (`prepareCatalogue`) */
  videos: ReadonlyArray<Listed<CatalogueVideo>>;
}>): Promise<PreparedShows> => {
  const prepared = await prepareStored<ReadonlyArray<string>, CatalogueShow>({
    builder,
    freshness: FRESHNESS,
    hasTime,
    keyOf: ({ id }) => id,
    name: `hbomax:shows:${market}`,
    now,
    restricted: kids,
    start: (from) => [
      ...new Set(
        videos.flatMap(({ entry, seen }) =>
          entry.show && (from === null || seen >= from) ? [entry.show] : [],
        ),
      ),
    ],
    step: async (ids) => {
      const batch = ids.slice(0, SHOWS_A_REQUEST);
      const rest = ids.slice(SHOWS_A_REQUEST);
      const read = batch.length > 0 ? await nameShows(batch) : null;
      if (read && !read.ok) {
        return read;
      }
      return {
        entries: [...(read?.names ?? [])].map(([id, name]) => ({ id, name })),
        work: rest.length > 0 ? rest : null,
      };
    },
  });
  return prepared.ok && 'entries' in prepared
    ? { ok: true, shows: prepared.entries.map(({ entry }) => entry) }
    : prepared;
};
