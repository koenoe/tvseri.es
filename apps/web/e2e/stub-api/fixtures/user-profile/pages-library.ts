import type {
  CreateListItem,
  LibraryItem,
  LibraryProgress,
  LibraryShelf,
  NextSeasonOutlook,
  PausedChoice,
  StoppedAt,
} from '@tvseri.es/schemas';
import {
  type LibraryEntry,
  SNOOZE_MS,
  shelfDate,
  shelvesOf,
  toLibraryIds,
} from '@tvseri.es/utils';

import { findShow, imgPath } from '../show/catalog.ts';
import { type ListName, listItems } from './library.ts';
import { PG_SHOW_COUNT, pgShowById, pgShows, seeded } from './pages-shows.ts';
import type { PersonName } from './people.ts';
import {
  bulkKeys,
  heavyKeys,
  type ProfileShow,
  type ShowKey,
  showById,
  showOf,
} from './shows.ts';
import { day, daysAgo } from './time.ts';

/**
 * The Library per person: every show a person has on a list, merged into
 * `LibraryEntry`s (the shape `@tvseri.es/utils` pages), plus the writes a test
 * makes (list adds and removes, stops and Watching again). The module is loaded once per
 * test namespace, so the writes are that test's.
 *
 * - Everyone's lists are the list routes' (`library.ts`, same dates), so the
 *   overview and the Library agree; a few people get older extras after them.
 * - alex stopped two In progress shows (Stopped shelf: one this year, one 2025),
 *   and is up to date on 26 running shows (a full first page of Up to date)
 *   found nowhere else on alex's pages.
 * - juno (alex visiting): favourites new to alex (`bulk40`–`bulk44`), shared
 *   finished (Pitt, Severance, McMafia), shows on alex's watchlist only
 *   (Frieren, Haikyu, Witch Hat, X-Men) and shows both favourited.
 * - the circle: each followed person watches something; oskar's latest is
 *   stopped; rumi has nothing in progress.
 * - `marathonwatcher-2026`: its own 320-show library (`pages-shows.ts`): 60 in
 *   progress (12 stopped), 48 on the watchlist over three years, 210
 *   finished, 98 favourites across finished and watching.
 * - `seenit`: two finished shows.
 * - mira (alex visiting): Watching's filters: three series waiting to binge
 *   (binge days in 9 and 30 days, one not dated) and two snoozed (back in
 *   20 and 60 days).
 */

const HEAVY = 'marathonwatcher-2026';
const DAY = 86_400_000;

type Dates = {
  watchlistAt: number | null;
  favouriteAt: number | null;
  finishedAt: number | null;
  upToDateAt: number | null;
  activeAt: number | null;
};

type Show = Readonly<{
  id: number;
  title: string;
  slug: string;
  posterPath: string | null;
  posterImage: string;
}>;

const LIST_FIELD = {
  favorites: 'favouriteAt',
  in_progress: 'activeAt',
  watched: 'finishedAt',
  watchlist: 'watchlistAt',
} as const satisfies Record<ListName, keyof Dates>;

const fromProfileShow = (show: ProfileShow): Show => ({
  id: show.id,
  posterImage: show.poster,
  posterPath: show.poster ? `/${show.poster.split('/').pop()}` : null,
  slug: show.slug || `show-${show.id}`,
  title: show.title,
});

export const catalogueShow = (id: number): ProfileShow | undefined =>
  pgShowById(id) ?? showById(id);

type Seed = Readonly<{
  shows: Map<number, Show>;
  dates: Map<number, Dates>;
  /** Stopped shows, with when they were stopped */
  stopped: Map<number, number>;
  /** Snoozed shows: when, and until when (prefs `paused: 'snooze'`) */
  snoozed: Map<number, Readonly<{ at: number; until: number }>>;
}>;

const emptyDates = (): Dates => ({
  activeAt: null,
  favouriteAt: null,
  finishedAt: null,
  upToDateAt: null,
  watchlistAt: null,
});

const newSeed = (): Seed => ({
  dates: new Map(),
  shows: new Map(),
  snoozed: new Map(),
  stopped: new Map(),
});

const put = (seed: Seed, show: Show, field: keyof Dates, at: number) => {
  seed.shows.set(show.id, show);
  const dates = seed.dates.get(show.id) ?? emptyDates();
  dates[field] = at;
  seed.dates.set(show.id, dates);
};

/** Library-only extras, older than every list item (so list pages keep their first rows) */
type Extra = Readonly<{
  key: ShowKey;
  lists: ReadonlyArray<ListName>;
}>;

const EXTRAS: Partial<Record<PersonName, ReadonlyArray<Extra>>> = {
  bea: [
    { key: 'whiteLotus', lists: ['in_progress'] },
    { key: 'severance', lists: ['watched', 'favorites'] },
  ],
  juno: [
    ...bulkKeys(40, 43).map(
      (key): Extra => ({ key, lists: ['favorites', 'watched'] }),
    ),
    { key: 'bulk43', lists: ['watched'] },
    { key: 'bulk44', lists: ['in_progress', 'favorites'] },
  ],
  leo: [{ key: 'theChosen', lists: ['in_progress'] }],
  noor: [{ key: 'gildedAge', lists: ['in_progress'] }],
  oskar: [
    // the latest is stopped: oskar is watching the one before it
    { key: 'ringsOfPower', lists: ['in_progress'] },
    { key: 'gildedAge', lists: ['in_progress'] },
  ],
  rumi: [
    { key: 'blackDoves', lists: ['watched'] },
    { key: 'mobland', lists: ['watched', 'favorites'] },
  ],
  seenit: [
    { key: 'severance', lists: ['watched'] },
    { key: 'pitt', lists: ['watched'] },
  ],
  tamsin: [
    { key: 'shogun', lists: ['in_progress', 'favorites'] },
    { key: 'lastOfUs', lists: ['watched'] },
  ],
};

/** Stopped In progress shows (prefs `paused: 'stop'`), with when they were stopped */
const STOPPED: Partial<Record<PersonName, ReadonlyArray<[ShowKey, number]>>> = {
  alex: [
    ['theChosen', daysAgo(40)],
    ['midsomer', Date.UTC(2025, 4, 10, 20)],
  ],
  oskar: [['ringsOfPower', daysAgo(1)]],
};

/** Running snoozes (prefs `paused: 'snooze'`): show id, back in this many days */
const SNOOZED: Partial<Record<PersonName, ReadonlyArray<[number, number]>>> = {
  mira: [
    [992007, 60],
    [992008, 20],
  ],
};

/**
 * Waits to binge that hold (prefs `waitSeason`, `waitingSeason`): show id and
 * the binge day in this many days, null while not dated
 */
const WAITING: Partial<
  Record<PersonName, ReadonlyArray<[number, number | null]>>
> = {
  mira: [
    [992003, 30],
    [992004, null],
    [992005, 9],
  ],
};

/** Library-only: caught up on running shows (UP_TO_DATE), older than every list item */
const UP_TO_DATE: Partial<Record<PersonName, ReadonlyArray<ShowKey>>> = {
  alex: heavyKeys(0, 26),
};

const LISTS: ReadonlyArray<ListName> = [
  'in_progress',
  'watched',
  'favorites',
  'watchlist',
];

const listSeed = (name: PersonName): Seed => {
  const seed = newSeed();
  let oldest = Number.POSITIVE_INFINITY;
  for (const list of LISTS) {
    for (const item of listItems(name, list)) {
      const show = showById(item.id);
      if (show) {
        put(seed, fromProfileShow(show), LIST_FIELD[list], item.createdAt);
        oldest = Math.min(oldest, item.createdAt);
      }
    }
  }
  const start = Number.isFinite(oldest) ? oldest : daysAgo(3);
  (EXTRAS[name] ?? []).forEach(({ key, lists }, index) => {
    for (const list of lists) {
      put(
        seed,
        fromProfileShow(showOf(key)),
        LIST_FIELD[list],
        start - (index + 1) * 5 * DAY - (list === 'favorites' ? DAY : 0),
      );
    }
  });
  (UP_TO_DATE[name] ?? []).forEach((key, index) => {
    put(
      seed,
      fromProfileShow(showOf(key)),
      'upToDateAt',
      start - (index + 1) * 3 * DAY,
    );
  });
  for (const [key, at] of STOPPED[name] ?? []) {
    seed.stopped.set(showOf(key).id, at);
  }
  for (const [id, days] of SNOOZED[name] ?? []) {
    const until = daysAgo(-days);
    seed.snoozed.set(id, { at: until - SNOOZE_MS, until });
  }
  return seed;
};

/**
 * A person's Watching series waiting to binge, with the binge day (null:
 * not dated), as the API reads them (`readWatchingWaits`)
 */
export const waitingOf = (
  name: PersonName,
): ReadonlyMap<number, string | null> =>
  new Map(
    (WAITING[name] ?? []).map(([id, days]) => [
      id,
      days === null ? null : day(days),
    ]),
  );

/** The heavy Library: roles from a seeded shuffle, dates over three years */
const heavySeed = (): Seed => {
  const seed = newSeed();
  const random = seeded(2026);
  const order = Array.from({ length: PG_SHOW_COUNT }, (_, index) => index);
  for (let index = order.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [order[index], order[other]] = [order[other] ?? 0, order[index] ?? 0];
  }
  const between = (from: number, to: number) =>
    Math.round((from + random() * (to - from)) / 60_000) * 60_000;
  const shows = pgShows();
  const role = (from: number, to: number) =>
    order.slice(from, to).map((index) => fromProfileShow(shows[index]!));

  const inProgress = role(0, 60);
  const finished = role(60, 270);
  const watchlist = role(270, 318);
  const favouriteOnly = role(318, 320);

  inProgress.forEach((show, index) => {
    // most this year, a few last year (a show you stopped)
    const at =
      index < 50
        ? between(Date.UTC(2026, 0, 2), Date.UTC(2026, 10, 1))
        : between(Date.UTC(2025, 1, 1), Date.UTC(2025, 11, 20));
    put(seed, show, 'activeAt', at);
    if (index % 5 === 2 && seed.stopped.size < 12) {
      seed.stopped.set(
        show.id,
        seed.stopped.size < 8
          ? between(at, Date.UTC(2026, 10, 5))
          : between(Date.UTC(2025, 0, 5), Date.UTC(2025, 11, 1)),
      );
    }
    if (index < 26) {
      put(seed, show, 'favouriteAt', at - 30 * DAY);
    }
  });
  finished.forEach((show, index) => {
    const at = between(Date.UTC(2024, 0, 10), Date.UTC(2026, 9, 30));
    put(seed, show, 'finishedAt', at);
    if (index % 3 === 0) {
      put(seed, show, 'favouriteAt', at + DAY);
    }
  });
  watchlist.forEach((show) => {
    put(
      seed,
      show,
      'watchlistAt',
      between(Date.UTC(2023, 10, 15), Date.UTC(2026, 10, 1)),
    );
  });
  for (const show of favouriteOnly) {
    put(
      seed,
      show,
      'favouriteAt',
      between(Date.UTC(2024, 5, 1), Date.UTC(2026, 5, 1)),
    );
  }
  return seed;
};

// The store: seeds plus this namespace's writes

const seeds = new Map<PersonName, Seed>();

/** A person's Library as seeded again, for a test outside a namespace */
export const resetLibrary = (name: PersonName): void => {
  seeds.delete(name);
};

const seedOf = (name: PersonName): Seed => {
  let seed = seeds.get(name);
  if (!seed) {
    seed = name === HEAVY ? heavySeed() : listSeed(name);
    seeds.set(name, seed);
  }
  return seed;
};

/**
 * Every show of a person's library, merged (stopped whatever list holds it,
 * none too: a stop is no list)
 */
export const entriesOf = (name: PersonName): LibraryEntry[] => {
  const seed = seedOf(name);
  return [...seed.dates]
    .filter(
      ([id, dates]) =>
        seed.stopped.has(id) || Object.values(dates).some((at) => at !== null),
    )
    .map(([id, dates]) => {
      const show = seed.shows.get(id)!;
      // as the API reads it: snoozed until it runs out (`isSnoozed`)
      const snooze = seed.snoozed.get(id);
      const snoozed = snooze && snooze.until > Date.now() ? snooze : null;
      return {
        ...dates,
        id,
        posterPath: show.posterPath,
        slug: show.slug,
        snoozedAt: snoozed?.at ?? null,
        snoozedUntil: snoozed?.until ?? null,
        stoppedAt: seed.stopped.get(id) ?? null,
        title: show.title,
      };
    });
};

/**
 * A list add as the web sends it: the id (and Undo's `createdAt`). As the API
 * names the item from TMDB, the stub names it from its catalogues: the
 * profile's, else the show page's
 */
export type ListAddBody = Partial<CreateListItem>;

/** A show outside the profile's catalogue, as the show page's stub knows it */
const fromShowStub = (id: number): Show => {
  const show = findShow(id);
  return {
    id,
    posterImage: '',
    posterPath: show ? imgPath(show.poster) || null : null,
    slug: show?.slug ?? `show-${id}`,
    title: show?.title ?? `Show ${id}`,
  };
};

/** `POST /user/:id/list/:list` (favourites, watchlist): Undo sends the original `createdAt` */
export const addToList = (
  name: PersonName,
  list: 'favorites' | 'watchlist',
  body: ListAddBody,
) => {
  const id = Number(body.id);
  if (!Number.isSafeInteger(id)) {
    return;
  }
  const seed = seedOf(name);
  const known = seed.shows.get(id);
  const catalogue = catalogueShow(id);
  put(
    seed,
    known ?? (catalogue ? fromProfileShow(catalogue) : fromShowStub(id)),
    LIST_FIELD[list],
    typeof body.createdAt === 'number' ? body.createdAt : Date.now(),
  );
};

/** `DELETE /user/:id/list/:list/:id` */
export const removeFromList = (
  name: PersonName,
  list: 'favorites' | 'in_progress' | 'watchlist',
  id: number,
) => {
  const dates = seedOf(name).dates.get(id);
  if (dates) {
    dates[LIST_FIELD[list]] = null;
  }
};

/**
 * `PATCH /me/series/:id/prefs` `{ paused }`: a stop dates it (a stop at the
 * same place keeps its date, as the API's: the stub's place never moves);
 * Keep or no answer ends it
 */
export const setPaused = (
  name: PersonName,
  id: number,
  paused: PausedChoice | null,
) => {
  const { snoozed, stopped } = seedOf(name);
  if (paused === 'stop') {
    stopped.set(id, stopped.get(id) ?? Date.now());
  } else {
    stopped.delete(id);
  }
  if (paused === 'snooze') {
    const at = Date.now();
    snoozed.set(id, { at, until: at + SNOOZE_MS });
  } else {
    snoozed.delete(id);
  }
};

/** A person's snooze of a show while it runs (`isSnoozed`), else null */
export const snoozeOf = (name: PersonName, id: number) => {
  const snooze = seedOf(name).snoozed.get(id);
  return snooze && snooze.until > Date.now() ? snooze : null;
};

/**
 * Where a person's stopped show stopped, as the API records it: its last
 * watch (the Library's progress) and the day it was stopped; null when it
 * isn't stopped
 */
export const stoppedPlaceOf = (
  name: PersonName,
  id: number,
): StoppedAt | null => {
  const at = seedOf(name).stopped.get(id);
  const show = catalogueShow(id);
  const code = show ? progressOf(show).lastWatched : null;
  return at !== undefined && code ? { at, code } : null;
};

const code = (season: number, episode: number) =>
  `S${String(season).padStart(2, '0')}E${String(episode).padStart(2, '0')}`;

const perSeasonOf = (show: ProfileShow) =>
  Math.max(1, Math.ceil(show.episodes / show.seasons));

/** Episodes per season, in the split every progress code counts in */
export const seasonSizes = (show: ProfileShow): number[] => {
  const perSeason = perSeasonOf(show);
  return Array.from({ length: show.seasons }, (_, index) =>
    Math.max(0, Math.min(perSeason, show.episodes - index * perSeason)),
  );
};

const codeAt = (show: ProfileShow, index: number) => {
  const perSeason = perSeasonOf(show);
  return {
    code: code(
      Math.floor((index - 1) / perSeason) + 1,
      ((index - 1) % perSeason) + 1,
    ),
    season: Math.floor((index - 1) / perSeason) + 1,
  };
};

/** The owner's progress in an In progress show: deterministic per show */
export const progressOf = (show: ProfileShow): LibraryProgress => {
  const random = seeded(show.id);
  const total = show.episodes;
  const airing = show.status === 'Returning Series' && show.id % 2 === 0;
  const aired = airing ? Math.max(1, total - 1 - (show.id % 3)) : total;
  const watched = Math.max(
    1,
    Math.min(aired, Math.round(aired * (0.1 + random() * 0.85))),
  );
  const last = codeAt(show, watched);
  return {
    aired,
    airing,
    lastSeason: last.season,
    lastWatched: last.code,
    next: watched < aired ? codeAt(show, watched + 1).code : null,
    total,
    toWatch: aired - watched,
    watched,
  };
};

/**
 * How many of a show's first episodes the seeds count as watched: the
 * Library's progress while In progress, every aired one once finished. The
 * marking routes start a person's show from these (`show/store.ts`).
 */
export const seededWatchedCount = (name: PersonName, id: number): number => {
  const dates = seedOf(name).dates.get(id);
  const show = catalogueShow(id);
  if (!dates || !show) {
    return 0;
  }
  const progress = progressOf(show);
  if (dates.activeAt !== null) {
    return progress.watched;
  }
  return dates.finishedAt !== null ? progress.aired : 0;
};

/** Watched fraction per show, for "Most left" */
export const progressFractions = (entries: ReadonlyArray<LibraryEntry>) =>
  new Map(
    entries.flatMap((entry) => {
      const show = catalogueShow(entry.id);
      if (!show || entry.activeAt === null) {
        return [];
      }
      const progress = progressOf(show);
      return [[entry.id, progress.watched / progress.aired] as const];
    }),
  );

const PROGRESS_SHELVES: ReadonlyArray<LibraryShelf> = [
  'watching',
  'stopped',
  'favourites',
];

/**
 * When an Up to date show is back, one of each kind by id: a dated season,
 * an estimate, a renewal with no guess; nothing for one that ended
 */
const returnsOf = (show: ProfileShow): NextSeasonOutlook | undefined => {
  if (show.status !== 'Returning Series') {
    return undefined;
  }
  const season = show.seasons + 1;
  switch (show.id % 3) {
    case 0:
      return { date: '2027-03-04', season };
    case 1:
      return {
        estimate: {
          basis: { count: 3, kind: 'gaps', max: 13, min: 11 },
          centre: '2027-03',
          confidence: 'high',
          late: false,
          window: { from: '2027-02', to: '2027-04' },
        },
        season,
      };
    default:
      return { estimate: null, season };
  }
};

/** A series waiting to binge says so, with its binge day (a season of 10) */
const withWaiting = (
  progress: LibraryProgress,
  waiting: ReadonlyMap<number, string | null>,
  id: number,
): LibraryProgress =>
  waiting.has(id)
    ? { ...progress, waiting: { count: 10, date: waiting.get(id) ?? null } }
    : progress;

/** One tile as the API answers it */
export const toLibraryItem = (
  name: PersonName,
  entry: LibraryEntry,
  shelf: LibraryShelf,
): LibraryItem => {
  const show = catalogueShow(entry.id);
  return {
    addedAt: shelfDate(entry, shelf),
    facts: show
      ? {
          hasAired: true,
          seasonCount: show.seasons,
          status: show.status,
          totalRuntime: show.runtime * show.episodes,
          type: show.type,
        }
      : null,
    finishedAt: entry.finishedAt,
    id: entry.id,
    on: shelvesOf(entry),
    posterImage:
      seedOf(name).shows.get(entry.id)?.posterImage ?? show?.poster ?? '',
    progress:
      show && entry.activeAt !== null && PROGRESS_SHELVES.includes(shelf)
        ? withWaiting(progressOf(show), waitingOf(name), entry.id)
        : null,
    ...(shelf === 'up-to-date' && show && { returns: returnsOf(show) }),
    slug: entry.slug,
    ...(shelf === 'watching' &&
      entry.snoozedUntil !== null && { snoozedUntil: entry.snoozedUntil }),
    stoppedAt: stoppedPlaceOf(name, entry.id),
    title: entry.title,
    // Finished and Favourites draw the finished date; seenit's shows were
    // marked "Seen it" (every episode undated): "Seen, no date"
    ...(shelf === 'finished' || shelf === 'favourites'
      ? { undated: entry.finishedAt !== null && UNDATED_ONLY.has(name) }
      : {}),
  };
};

/** People whose finished shows were only marked "Seen it" (no dates) */
const UNDATED_ONLY: ReadonlySet<PersonName> = new Set(['seenit']);

/** The viewer's lists, as the visitor filters read them */
export const libraryIdsOf = (name: PersonName) => toLibraryIds(entriesOf(name));

/** The heavy Library's shows by role, for the diary */
export const heavyShows = () => {
  const entries = entriesOf(HEAVY);
  const pick = (test: (entry: LibraryEntry) => boolean) =>
    entries
      .filter(test)
      .map((entry) => catalogueShow(entry.id)!)
      .sort((a, b) => a.id - b.id);
  return {
    finished: pick((entry) => entry.finishedAt !== null),
    inProgress: pick((entry) => entry.activeAt !== null),
  };
};
