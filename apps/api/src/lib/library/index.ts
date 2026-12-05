import { QueryCommand } from '@aws-sdk/client-dynamodb';
import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';
import {
  episodeCode,
  type LibraryCounts,
  type LibraryFilter,
  type LibraryItem,
  type LibraryPage,
  type LibraryProgress,
  type LibraryShelf,
  type LibrarySort,
  type NextSeasonOutlook,
  type SeriesFacts,
  type SeriesPrefs,
  type StoppedAt,
  type WatchingNow,
} from '@tvseri.es/schemas';
import {
  buildPosterImageUrl,
  hasAiredAt,
  isOnShelf,
  isOver,
  isSeasonPremiere,
  isSnoozed,
  isStopped,
  type LibraryEntry,
  type LibraryLetter,
  lastWatchOf,
  queryShelf,
  shelfCounts,
  shelfDate,
  shelvesOf,
  stoppedAtOf,
} from '@tvseri.es/utils';
import { Resource } from 'sst';
import { bingeKey, readBingeDays } from '@/lib/bingeDay';
import client from '@/lib/db/client';
import { getTasteIds } from '@/lib/db/list';
import {
  LIST_PREFIX,
  listIndexPk,
  PREF_PREFIX,
  parseListItemSk,
  parsePrefSk,
  userPk,
} from '@/lib/db/list/keys';
import { EMPTY_PREFS, getSeriesPrefsMany, toSeriesPrefs } from '@/lib/db/prefs';
import { queryAll } from '@/lib/db/query';
import { renewalOfFacts } from '@/lib/nextSeason';
import { analyzeShow, type WatchedEpisode } from '@/lib/overview/analyze';
import { readShowItems } from '@/lib/rollups';
import { getSeriesFacts, peekSeriesFacts } from '@/lib/seriesFacts';
import {
  airedEpisodesAt,
  episodeTotalAt,
  seasonCountAt,
  seasonsOutlookAt,
} from '@/lib/seriesFacts/aired';
import { createLimiter } from '@/utils/limit';

/**
 * The profile Library: one user's lists and prefs read in two
 * Queries of their Lists partition, merged into one entry per show, then
 * shelved, sorted, filtered and paged in memory by `@tvseri.es/utils`
 * (the stub API runs the same code). Reads only; writes nothing.
 */

/** "Most left" reads progress for at most this many watching shows (most recently active first) */
const LEFT_SORT_CAP = 200;

const WATCHED_CONCURRENCY = 10;

const LISTS = {
  FAVORITES: 'favouriteAt',
  IN_PROGRESS: 'activeAt',
  UP_TO_DATE: 'upToDateAt',
  WATCHED: 'finishedAt',
  WATCHLIST: 'watchlistAt',
} as const;

type ListName = keyof typeof LISTS;

type Prefs = Pick<
  SeriesPrefs,
  | 'skipped'
  | 'paused'
  | 'pausedAt'
  | 'snoozedUntil'
  | 'stoppedAt'
  | 'waitSeason'
>;

export type Library = Readonly<{
  entries: ReadonlyArray<LibraryEntry>;
  /** Poster URLs of items written before `posterPath` existed */
  legacyPosters: ReadonlyMap<number, string>;
  prefs: ReadonlyMap<number, Prefs>;
}>;

/**
 * Every item of the partition under one sort-key prefix, paged until
 * DynamoDB has nothing left (a 1 MB page holds about 2,500 list items).
 */
const queryPrefix = async (
  userId: string,
  prefix: string,
  attributes: ReadonlyArray<string>,
  consistent: boolean,
) => {
  return queryAll({
    ConsistentRead: consistent,
    ExpressionAttributeNames: Object.fromEntries(
      attributes.map((name, index) => [`#a${index}`, name]),
    ),
    ExpressionAttributeValues: marshall({
      ':pk': userPk(userId),
      ':prefix': prefix,
    }),
    KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
    ProjectionExpression: attributes.map((_, index) => `#a${index}`).join(', '),
    TableName: Resource.Lists.name,
  });
};

type Draft = {
  -readonly [K in keyof LibraryEntry]: LibraryEntry[K];
};

/**
 * A user's whole library: the list items (`LIST#`) and the prefs (`PREF#`)
 * of their Lists partition, in two Queries (parked watchlist copies,
 * `PARKED#`, sit between the two prefixes and are never read). Custom
 * lists and RESUMING_SOON (a subset of Up to date) are left out. Every
 * listed show is an entry, and every stopped one, listed or not.
 * `consistent`: right after a write, which it must see. `now`: when a
 * snooze is read as still running (`isSnoozed`).
 */
export const readLibrary = async (
  userId: string,
  {
    consistent = false,
    now = Date.now(),
  }: Readonly<{ consistent?: boolean; now?: number }> = {},
): Promise<Library> => {
  const [listItems, prefItems] = await Promise.all([
    queryPrefix(
      userId,
      LIST_PREFIX,
      ['sk', 'createdAt', 'title', 'slug', 'posterPath', 'posterImage'],
      consistent,
    ),
    queryPrefix(
      userId,
      PREF_PREFIX,
      [
        'sk',
        'paused',
        'pausedAt',
        'skipped',
        'snoozedUntil',
        'stoppedAt',
        'waitAt',
        'waitSeason',
        'waitUntil',
      ],
      consistent,
    ),
  ]);

  const prefs = new Map<number, Prefs>();
  for (const item of prefItems) {
    const seriesId = parsePrefSk(String(item.sk));
    if (seriesId !== null) {
      prefs.set(seriesId, toSeriesPrefs(item));
    }
  }

  const drafts = new Map<number, Draft>();
  const draftOf = (id: number): Draft =>
    drafts.get(id) ?? {
      activeAt: null,
      favouriteAt: null,
      finishedAt: null,
      id,
      posterPath: null,
      slug: '',
      snoozedAt: null,
      snoozedUntil: null,
      stoppedAt: null,
      title: '',
      upToDateAt: null,
      watchlistAt: null,
    };
  const legacyPosters = new Map<number, string>();
  for (const item of listItems) {
    const parsed = parseListItemSk(String(item.sk));
    const list = parsed?.listId as ListName | undefined;
    if (!parsed || !list || !(list in LISTS)) {
      continue;
    }
    const id = parsed.id;
    const draft = draftOf(id);
    draft[LISTS[list]] = Number(item.createdAt ?? 0);
    draft.title ||= String(item.title ?? '');
    draft.slug ||= String(item.slug ?? '');
    draft.posterPath ??= (item.posterPath as string | undefined) || null;
    if (typeof item.posterImage === 'string' && item.posterImage) {
      legacyPosters.set(id, item.posterImage);
    }
    drafts.set(id, draft);
  }

  // A stop is no list: a stopped show in none (taken out of In progress by
  // hand) is still on Stopped, untitled until a page names it (`named`)
  for (const [id, showPrefs] of prefs) {
    if (isStopped(showPrefs) && !drafts.has(id)) {
      drafts.set(id, draftOf(id));
    }
  }

  // Stopped whatever list holds the show (a caught-up, finished or favourite
  // one too); a stop with no place stored sorts by when it was stopped. A
  // snooze holds only until it runs out: nothing is written then
  const entries = [...drafts.values()].map((draft): LibraryEntry => {
    const showPrefs = prefs.get(draft.id);
    const snoozed = isSnoozed(showPrefs, now);
    return {
      ...draft,
      snoozedAt: snoozed ? (showPrefs?.pausedAt ?? 0) : null,
      snoozedUntil: snoozed ? (showPrefs?.snoozedUntil ?? null) : null,
      stoppedAt: isStopped(showPrefs)
        ? (showPrefs?.stoppedAt?.at ?? showPrefs?.pausedAt ?? 0)
        : null,
    };
  });
  return { entries, legacyPosters, prefs };
};

export const getLibrarySummary = async (
  ownerId: string,
): Promise<LibraryCounts> => shelfCounts((await readLibrary(ownerId)).entries);

/** The owner's progress in one show (regular episodes only) */
const toProgress = (
  facts: SeriesFacts,
  watched: ReadonlyArray<WatchedEpisode>,
  prefs: Prefs,
  now: number,
): LibraryProgress => {
  const state = analyzeShow({ facts, prefs, watched }, now);
  const next = facts.nextEpisodeToAir;
  return {
    aired: state.progress.aired.length,
    airing: Boolean(
      next?.airDate &&
        !hasAiredAt(next.airDate, now) &&
        !isSeasonPremiere(next, facts.seasons),
    ),
    lastSeason: state.lastWatched?.season ?? null,
    lastWatched: state.lastWatched
      ? episodeCode({
          episodeNumber: state.lastWatched.episode,
          seasonNumber: state.lastWatched.season,
        })
      : null,
    next: state.nextUp
      ? episodeCode({
          episodeNumber: state.nextUp.episode,
          seasonNumber: state.nextUp.season,
        })
      : null,
    // At `now`, as aired is: the cached facts' total lags a premiere day
    total: episodeTotalAt(facts, now),
    toWatch: state.progress.open.length,
    // Dated with the season's own binge day later (`withBingeDays`)
    ...(state.waiting && { waiting: { date: state.waiting.until } }),
    watched: state.progress.watched,
  };
};

/**
 * The page's waiting shows with their season's binge day as it is now (the
 * shared season cache, `readBingeDays`' one cap), not the one the wait was
 * chosen with
 */
const withBingeDays = async (
  progress: Map<number, LibraryProgress>,
  ids: ReadonlyArray<number>,
  facts: ReadonlyMap<number, SeriesFacts>,
  prefs: ReadonlyMap<number, Prefs>,
) => {
  const reads = ids.flatMap((id) => {
    const season = prefs.get(id)?.waitSeason?.season;
    const showFacts = facts.get(id);
    return progress.get(id)?.waiting && season !== undefined && showFacts
      ? [{ facts: showFacts, season }]
      : [];
  });
  const days = await readBingeDays(reads);
  for (const { facts: showFacts, season } of reads) {
    const value = progress.get(showFacts.id);
    const binge = days.get(bingeKey(showFacts.id, season));
    if (value && binge) {
      progress.set(showFacts.id, { ...value, waiting: { date: binge.date } });
    }
  }
};

/** Progress for each show TMDB knows, from its watched items */
const progressOf = (
  ids: ReadonlyArray<number>,
  facts: ReadonlyMap<number, SeriesFacts>,
  items: ReadonlyMap<number, ReadonlyArray<WatchedEpisode>>,
  prefs: ReadonlyMap<number, Prefs>,
  now: number,
): Map<number, LibraryProgress> =>
  new Map(
    ids.flatMap((id) => {
      const showFacts = facts.get(id);
      return showFacts
        ? [
            [
              id,
              toProgress(
                showFacts,
                items.get(id) ?? [],
                prefs.get(id) ?? EMPTY_PREFS,
                now,
              ),
            ] as const,
          ]
        : [];
    }),
  );

/**
 * When an Up to date show is back, as the show page's Next season says it:
 * its next episode's date and season while one is dated, else the coming
 * season's date or when it is probably back (the calendar's rule,
 * `renewalOfFacts`). Undefined when its facts are unknown, it is over, or
 * no coming season is known (the rest of a split season).
 */
const returnsOf = (
  facts: SeriesFacts | undefined,
  now: number,
): NextSeasonOutlook | undefined => {
  if (!facts || isOver(facts)) return undefined;
  const next = facts.nextEpisodeToAir;
  if (next?.airDate) {
    return { date: next.airDate, season: next.seasonNumber };
  }
  const renewal = renewalOfFacts(facts, now);
  if (!renewal) return undefined;
  if ('date' in renewal) {
    return { date: renewal.date, season: renewal.season };
  }
  if (renewal.resumes) return undefined;
  return {
    estimate: renewal.estimate,
    ...(renewal.irregular && { irregular: renewal.irregular }),
    season: renewal.season,
  };
};

/** The shelves whose tiles draw the finished date (or "Seen, no date") */
const FINISHED_DATE_SHELVES: ReadonlyArray<LibraryShelf> = [
  'finished',
  'favourites',
];

/**
 * Finished shows whose every regular episode is "I don't remember" (Get
 * started's "Seen it"), from their watched items.
 */
const undatedOf = (
  ids: ReadonlyArray<number>,
  items: ReadonlyMap<number, ReadonlyArray<WatchedEpisode>>,
): ReadonlySet<number> =>
  new Set(
    ids.filter((id) => {
      const regular = (items.get(id) ?? []).filter(
        (episode) => episode.seasonNumber > 0,
      );
      return (
        regular.length > 0 && regular.every((episode) => episode.dateUnknown)
      );
    }),
  );

const fractionOf = (progress: LibraryProgress) =>
  progress.aired > 0
    ? // done (watched or skipped): the aired ones less the open (`toWatch`)
      (progress.aired - progress.toWatch) / progress.aired
    : 1;

/** The shelves whose tiles draw progress */
const PROGRESS_SHELVES: ReadonlyArray<LibraryShelf> = [
  'watching',
  'stopped',
  'favourites',
];

/**
 * Where each stopped show of the page stopped (`stoppedAtOf`): as recorded,
 * else (a stop with no place stored) from its watched items
 */
const stopsOf = (
  entries: ReadonlyArray<LibraryEntry>,
  prefs: ReadonlyMap<number, Prefs>,
  items: ReadonlyMap<number, ReadonlyArray<WatchedEpisode>>,
): ReadonlyMap<number, StoppedAt | null> =>
  new Map(
    entries
      .filter((entry) => entry.stoppedAt !== null)
      .map((entry) => [
        entry.id,
        stoppedAtOf(
          prefs.get(entry.id),
          lastWatchOf(items.get(entry.id) ?? []),
        ),
      ]),
  );

/** The page's stopped shows without a recorded place: their watched items are read */
const unplacedStops = (
  entries: ReadonlyArray<LibraryEntry>,
  prefs: ReadonlyMap<number, Prefs>,
) =>
  entries
    .filter(
      (entry) => entry.stoppedAt !== null && !prefs.get(entry.id)?.stoppedAt,
    )
    .map((entry) => entry.id);

/**
 * The shelf's entries with the untitled ones (stops in no list, `readLibrary`)
 * named from their stored facts, so they sort, find and letter by name: one
 * Cache read, never TMDB, and only when the shelf holds one. A show without
 * stored facts stays untitled here; the page's facts read names its tile.
 */
const named = async (
  entries: ReadonlyArray<LibraryEntry>,
  shelf: LibraryShelf,
): Promise<
  Readonly<{
    entries: ReadonlyArray<LibraryEntry>;
    facts: ReadonlyMap<number, SeriesFacts>;
  }>
> => {
  const untitled = entries
    .filter((entry) => !entry.title && isOnShelf(entry, shelf))
    .map((entry) => entry.id);
  if (untitled.length === 0) {
    return { entries, facts: new Map() };
  }
  const facts = await peekSeriesFacts(untitled);
  return {
    entries: entries.map((entry) => {
      const showFacts = entry.title ? undefined : facts.get(entry.id);
      return showFacts
        ? {
            ...entry,
            posterPath: showFacts.posterPath,
            slug: showFacts.slug,
            title: showFacts.title,
          }
        : entry;
    }),
    facts,
  };
};

export type ShelfPageInput = Readonly<{
  ownerId: string;
  /** null: the owner is looking */
  visitorId: string | null;
  shelf: LibraryShelf;
  sort: LibrarySort;
  q?: string;
  from?: LibraryLetter;
  with?: LibraryFilter;
  cursor?: string;
  before?: string;
  limit: number;
  now: number;
}>;

/**
 * One page of a shelf. Reads: the owner's library (2 Queries); a visitor's
 * own list ids (1 keys-only Query, for the filters); then, side by side, the
 * facts of the page's shows (Cache table, TMDB on a miss) and one per-show
 * summaries read for the shows whose tiles draw progress or "Seen, no date".
 * `sort=left` first reads facts and progress for up to 200 watching shows.
 * Throws `LibraryQueryError` (400).
 */
export const getShelfPage = async (
  input: ShelfPageInput,
): Promise<LibraryPage> => {
  const owner = input.visitorId === null;
  const [library, viewer] = await Promise.all([
    readLibrary(input.ownerId, { now: input.now }),
    input.visitorId ? getTasteIds(input.visitorId) : undefined,
  ]);
  const shelved = await named(library.entries, input.shelf);

  const facts = new Map<number, SeriesFacts>(shelved.facts);
  let progress = new Map<number, LibraryProgress>();
  if (input.sort === 'left') {
    const watching = shelved.entries
      .filter((entry) => isOnShelf(entry, 'watching'))
      .sort((a, b) => (b.activeAt ?? 0) - (a.activeAt ?? 0))
      .slice(0, LEFT_SORT_CAP)
      .map((entry) => entry.id);
    const [watchingFacts, items] = await Promise.all([
      getSeriesFacts(watching),
      readShowItems(input.ownerId, watching),
    ]);
    for (const [id, value] of watchingFacts) {
      facts.set(id, value);
    }
    progress = progressOf(watching, facts, items, library.prefs, input.now);
  }

  const result = queryShelf(shelved.entries, {
    before: input.before,
    cursor: input.cursor,
    from: input.from,
    limit: input.limit,
    owner,
    progress:
      input.sort === 'left'
        ? new Map([...progress].map(([id, value]) => [id, fractionOf(value)]))
        : undefined,
    q: input.q,
    shelf: input.shelf,
    sort: input.sort,
    viewer,
    with: input.with,
  });

  const missingFacts = result.items
    .map((entry) => entry.id)
    .filter((id) => !facts.has(id));
  const drawsProgress = PROGRESS_SHELVES.includes(input.shelf);
  const needProgress = drawsProgress
    ? result.items
        .filter((entry) => entry.activeAt !== null && !progress.has(entry.id))
        .map((entry) => entry.id)
    : [];
  const datesFinish = FINISHED_DATE_SHELVES.includes(input.shelf);
  const finished = datesFinish
    ? result.items
        .filter((entry) => entry.finishedAt !== null)
        .map((entry) => entry.id)
    : [];
  const unplaced = unplacedStops(result.items, library.prefs);
  // The page's facts and its shows' watched items (progress, "Seen, no
  // date" and the places of stops with no place stored share one summaries
  // read) side by side
  const [pageFacts, items] = await Promise.all([
    getSeriesFacts(missingFacts),
    readShowItems(input.ownerId, [
      ...new Set([...needProgress, ...finished, ...unplaced]),
    ]),
  ]);
  for (const [id, value] of pageFacts) {
    facts.set(id, value);
  }
  for (const [id, value] of progressOf(
    needProgress,
    facts,
    items,
    library.prefs,
    input.now,
  )) {
    progress.set(id, value);
  }
  await withBingeDays(
    progress,
    result.items.map((entry) => entry.id),
    facts,
    library.prefs,
  );
  const undated = undatedOf(finished, items);
  const stops = stopsOf(result.items, library.prefs, items);

  return {
    ...result,
    filters: result.filters,
    items: result.items.map((entry): LibraryItem => {
      const showFacts = facts.get(entry.id);
      const posterPath = entry.posterPath ?? showFacts?.posterPath ?? null;
      const returns =
        input.shelf === 'up-to-date'
          ? returnsOf(showFacts, input.now)
          : undefined;
      return {
        addedAt: shelfDate(entry, input.shelf),
        facts: showFacts
          ? {
              hasAired: airedEpisodesAt(showFacts, input.now).total > 0,
              renewedSeason: seasonsOutlookAt(showFacts, input.now)
                .renewedSeason,
              seasonCount: seasonCountAt(showFacts, input.now),
              status: showFacts.status,
              totalRuntime: showFacts.totalRuntime,
              type: showFacts.type,
            }
          : null,
        finishedAt: entry.finishedAt,
        id: entry.id,
        on: shelvesOf(entry),
        posterImage: posterPath
          ? buildPosterImageUrl(posterPath)
          : (library.legacyPosters.get(entry.id) ?? ''),
        progress:
          drawsProgress && entry.activeAt !== null
            ? (progress.get(entry.id) ?? null)
            : null,
        ...(returns && { returns }),
        slug: entry.slug || showFacts?.slug || '',
        ...(input.shelf === 'snoozed' &&
          entry.snoozedUntil !== null && { snoozedUntil: entry.snoozedUntil }),
        stoppedAt: stops.get(entry.id) ?? null,
        title: entry.title || showFacts?.title || '',
        ...(datesFinish ? { undated: undated.has(entry.id) } : {}),
      };
    }),
    letters: [...result.letters],
  };
};

/** In progress items read per person: the first one not stopped or snoozed wins */
const WATCHING_CANDIDATES = 5;

/**
 * What someone is watching now, cheaply: their 5 most recent In progress
 * items (Lists `gsi2`, newest first) and those shows' prefs (one
 * BatchGetItem); the first not stopped wins. null when nothing is in
 * progress or all 5 are stopped.
 */
const readWatchingNow = async (userId: string): Promise<WatchingNow | null> => {
  const result = await client.send(
    new QueryCommand({
      ExpressionAttributeNames: {
        '#createdAt': 'createdAt',
        '#id': 'id',
        '#slug': 'slug',
        '#title': 'title',
      },
      ExpressionAttributeValues: marshall({
        ':pk': listIndexPk(userId, 'IN_PROGRESS'),
      }),
      IndexName: 'gsi2',
      KeyConditionExpression: 'gsi2pk = :pk',
      Limit: WATCHING_CANDIDATES,
      ProjectionExpression: '#id, #title, #slug, #createdAt',
      ScanIndexForward: false,
      TableName: Resource.Lists.name,
    }),
  );
  const candidates = (result.Items ?? []).map(
    (item) => unmarshall(item) as { id: number; title: string; slug: string },
  );
  if (candidates.length === 0) {
    return null;
  }
  const prefs = await getSeriesPrefsMany(
    userId,
    candidates.map((candidate) => candidate.id),
  );
  const now = Date.now();
  const show = candidates.find((candidate) => {
    const showPrefs = prefs.get(candidate.id);
    return !isStopped(showPrefs) && !isSnoozed(showPrefs, now);
  });
  return show
    ? { seriesId: show.id, slug: show.slug, title: show.title }
    : null;
};

/** `readWatchingNow` for each id, 10 at a time */
export const readWatchingNowMany = async (
  userIds: ReadonlyArray<string>,
): Promise<ReadonlyMap<string, WatchingNow | null>> => {
  const limit = createLimiter(WATCHED_CONCURRENCY);
  return new Map(
    await Promise.all(
      userIds.map((id) =>
        limit(async () => [id, await readWatchingNow(id)] as const),
      ),
    ),
  );
};
