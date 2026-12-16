import { MAX_EPISODES_PER_SERIES_MARK } from '@tvseri.es/constants';
import {
  type EpisodeForWatched,
  episodeCode,
  type Season,
  serviceOfSource,
  type TvSeries,
  type WatchedItem,
  type WatchProvider,
  type WatchSource,
  watchSourceOf,
} from '@tvseri.es/schemas';
import { hasAiredAt } from '@tvseri.es/utils';

import { readShow } from '@/lib/catalogue';
import {
  afterWatching,
  clearSkipped,
  clearSkippedCodes,
  endSnoozesBySync,
  endWaits,
  getSeriesPrefs,
} from '@/lib/db/prefs';
import {
  deleteWatchedItems,
  getAllWatchedForTvSeries,
  getWatchedEpisodeKeys,
  getWatchedForSeason,
  putWatchedItems,
  type WatchedPut,
  type WatchedWhen,
} from '@/lib/db/watched';
import { episodeSk } from '@/lib/db/watched/keys';
import { syncListsForMark } from '@/lib/listSync';
import { seasonForMark } from '@/lib/marking/catalog';
import { catalogued } from '@/lib/marking/catalogued';
import { TMDB_CONCURRENCY } from '@/lib/upstream/budget';
import { createLimiter } from '@/utils/limit';

import {
  NoSeasonsError,
  SeasonNotAiredError,
  TooManyEpisodesError,
} from './errors';

/**
 * The watch log: every way a user's watches are recorded or erased. A write
 * is the watched items, then the prefs side and then, for a viewer waiting on
 * the next screen, the show's lists placed in the request (the watched
 * stream places them after every write anyway: lib/listSync/README.md).
 */

/**
 * Who records the watches: it decides what follows the write (RULES) and
 * the source each written episode stores (`sourcesOf`)
 */
export type Writer = 'viewer' | 'restore' | 'import' | 'scrobble';

type Rule = Readonly<{
  prefs: (items: ReadonlyArray<WatchedItem>) => Promise<void>;
  /** Which written episodes are new watching that ends a wait for the full season */
  endsWaits: (item: WatchedItem) => boolean;
  /**
   * Which written episodes end a snooze only when watched after it was
   * chosen (`endSnoozesBySync`): a service sync's. A mark or scrobble ends
   * one whatever its date, through `prefs` (`afterWatching`)
   */
  endsSnoozeIfNewer: (item: WatchedItem) => boolean;
  /** Place the shows' lists in the request (syncListsForMark) */
  placeLists: boolean;
}>;

const always = () => true;
const never = () => false;

/** A service sync is new watching there; a CSV import restores history */
const fromSync = (item: WatchedItem) =>
  item.source !== undefined && serviceOfSource(item.source) !== null;

const RULES: Readonly<Record<Writer, Rule>> = {
  // An import or a service sync restores history too. Nobody waits on a
  // screen and a batch holds many shows: the stream places them. Only a
  // sync's watches are new watching that ends a wait, and a snooze when
  // watched after it was chosen (history synced late can't undo it); a
  // stop stays
  import: {
    endsSnoozeIfNewer: fromSync,
    endsWaits: fromSync,
    placeLists: false,
    prefs: clearSkipped,
  },
  // Undo putting marks back restores history, it is no new watching: only
  // un-skips (a stopped or snoozed show stays so, a wait stays). The viewer
  // waits on the screen
  restore: {
    endsSnoozeIfNewer: never,
    endsWaits: never,
    placeLists: true,
    prefs: clearSkipped,
  },
  // New watching from a media server: no screen waits, the stream places it
  scrobble: {
    endsSnoozeIfNewer: never,
    endsWaits: always,
    placeLists: false,
    prefs: afterWatching,
  },
  // New watching: un-skips, ends a stop or snooze (as Keep) and ends a
  // wait. Placed in the request: the viewer's next screen shows the lists
  viewer: {
    endsSnoozeIfNewer: never,
    endsWaits: always,
    placeLists: true,
    prefs: afterWatching,
  },
};

/**
 * One watched episode as its caller names it (the web, an import, TMDB): the
 * show by id and the episode by number. What they're called comes from TMDB
 * (`catalogued`), whatever else the caller carries.
 */
export type EpisodeMark = WatchedWhen &
  Readonly<{
    episode: Pick<
      EpisodeForWatched,
      'episodeNumber' | 'runtime' | 'seasonNumber'
    >;
    importId?: string;
    /** A restore: the source the record had (absent: unknown, kept so) */
    source?: WatchSource;
    tvSeries: Readonly<{ id: number }>;
    /** The service by id; its name and logo are TMDB's (`catalogued`) */
    watchProvider?: Readonly<{ id: number }> | null;
  }>;

type RecordOptions =
  | Readonly<{ writer: Exclude<Writer, 'import'> }>
  | Readonly<{
      writer: 'import';
      /**
       * Which of the written episodes to un-skip, per show, for an import that
       * reads (and keeps) them itself: no prefs write for the rest
       */
      unskipped?: (
        items: ReadonlyArray<WatchedItem>,
      ) => Promise<ReadonlyMap<number, ReadonlySet<string>>>;
    }>;

/**
 * The source each mark stores, by who writes it (HS Final, decision 5): a
 * viewer's mark is marked here, but a new date for a watched episode (Change
 * date) keeps where the record came from, read consistently first; a
 * restore puts back the record's own (the caller reads an older
 * record's from what it sent back); an import is its CSV or sync (from its
 * import id); a scrobble is Plex.
 */
const sourcesOf = async (
  userId: string,
  marks: ReadonlyArray<EpisodeMark>,
  writer: Writer,
): Promise<ReadonlyArray<WatchSource | undefined>> => {
  switch (writer) {
    case 'viewer': {
      const existing = await getWatchedEpisodeKeys(
        userId,
        marks.map((mark) => mark.tvSeries.id),
      );
      return marks.map((mark) => {
        const record = existing.get(
          episodeSk(
            mark.tvSeries.id,
            mark.episode.seasonNumber,
            mark.episode.episodeNumber,
          ),
        );
        return record ? record.source : 'here';
      });
    }
    case 'restore':
      return marks.map((mark) => mark.source);
    case 'import':
      return marks.map((mark) => watchSourceOf({ importId: mark.importId }));
    case 'scrobble':
      return marks.map(() => 'plex');
  }
};

/**
 * Records watched episodes (an episode twice once) with the show and episode
 * as TMDB has them, read from the stored copies (`catalogued`): never a
 * caller's names or images. Undo puts back an episode TMDB no longer lists
 * from its runtime alone, with no text. A show TMDB doesn't know is refused
 * (UnknownSeriesError) before anything is written. Returns the written items.
 */
export const recordMarks = async (
  userId: string,
  marks: ReadonlyArray<EpisodeMark>,
  options: RecordOptions,
): Promise<WatchedItem[]> => {
  const [stored, sources] = await Promise.all([
    // Undo puts a record back even when TMDB no longer lists its service
    catalogued(marks, {
      unknownProvider: options.writer === 'restore' ? 'drop' : 'refuse',
    }),
    sourcesOf(userId, marks, options.writer),
  ]);
  const items = await putWatchedItems(
    stored.map((mark, index) => ({ ...mark, source: sources[index], userId })),
  );
  const rule = RULES[options.writer];
  const prefs =
    options.writer === 'import' && options.unskipped
      ? clearSkippedCodes(userId, await options.unskipped(items))
      : rule.prefs(items);
  await Promise.all([
    prefs,
    endWaits(items.filter(rule.endsWaits)),
    endSnoozesBySync(items.filter(rule.endsSnoozeIfNewer)),
  ]);
  if (rule.placeLists) {
    await syncListsForMark(
      userId,
      marks.map((mark) => mark.tvSeries.id),
    );
  }
  return items;
};

/** Where the scope's episodes were watched (none given: unknown) */
type Provider = WatchProvider | null | undefined;

/** A season (`seasonNumber`) or every regular season of a show */
export type Scope = Readonly<{
  seriesId: number;
  seasonNumber?: number;
}>;

/**
 * A viewer's season or whole-show mark: the aired episodes neither watched
 * nor skipped are written (a skip stays a skip until that episode itself is
 * marked). Returns the scope's watched items, the ones watched before
 * included; undefined when TMDB has no aired show. Throws
 * SeasonNotAiredError, NoSeasonsError or TooManyEpisodesError before
 * anything is written.
 */
export const recordScopeMark = async (
  userId: string,
  scope: Scope,
  {
    watchProvider,
    when,
  }: Readonly<{
    /** Looked up alongside the show when it's still pending */
    watchProvider: Provider | Promise<Provider>;
    when: WatchedWhen;
  }>,
): Promise<WatchedItem[] | undefined> => {
  const [tvSeries, provider, skipped] = await Promise.all([
    fetchAiredSeries(scope.seriesId),
    watchProvider,
    skippedFor(userId, scope.seriesId),
  ]);

  if (!tvSeries) {
    return undefined;
  }

  const input = { skipped, tvSeries, userId, watchProvider: provider, when };
  const items =
    scope.seasonNumber === undefined
      ? await markTvSeries(input)
      : await markSeason({ ...input, seasonNumber: scope.seasonNumber });
  // The scope's items, the ones watched before too: the season or show was
  // watched now, so a stopped show is watched again even when nothing was new
  await Promise.all([
    RULES.viewer.prefs(items),
    endWaits(items.filter(RULES.viewer.endsWaits)),
  ]);
  await syncListsForMark(userId, [tvSeries.id], tvSeries);
  return items;
};

export type EpisodeRef = Readonly<{
  episodeNumber: number;
  seasonNumber: number;
  seriesId: number;
}>;

/**
 * A viewer's unmark: the episodes, or a scope's watched episodes (a whole
 * show's specials stay: they count nowhere a whole-show unmark is about, and
 * are unmarked one by one or by their season). The prefs stay as they are;
 * the shows are placed in the request. False when TMDB has no aired show for
 * a scope.
 */
export const eraseMarks = async (
  userId: string,
  target: Readonly<{ episodes: ReadonlyArray<EpisodeRef> }> | Scope,
): Promise<boolean> => {
  if ('episodes' in target) {
    await deleteWatchedItems(
      target.episodes.map((episode) => ({ ...episode, userId })),
    );
    await syncListsForMark(
      userId,
      target.episodes.map((episode) => episode.seriesId),
    );
    return true;
  }

  const { seasonNumber } = target;
  const tvSeries = await fetchAiredSeries(target.seriesId);
  if (!tvSeries) {
    return false;
  }
  const watched =
    seasonNumber === undefined
      ? (
          await getAllWatchedForTvSeries({
            attributes: ['episodeNumber', 'seasonNumber'],
            tvSeriesId: tvSeries.id,
            userId,
          })
        ).filter((item) => item.seasonNumber > 0)
      : (
          await getWatchedForSeason({
            attributes: ['episodeNumber'],
            seasonNumber,
            tvSeriesId: tvSeries.id,
            userId,
          })
        ).map((item) => ({ ...item, seasonNumber }));
  await deleteWatchedItems(
    watched.map((item) => ({
      episodeNumber: item.episodeNumber,
      seasonNumber: item.seasonNumber,
      seriesId: tvSeries.id,
      userId,
    })),
  );
  await syncListsForMark(userId, [tvSeries.id], tvSeries);
  return true;
};

const fetchAiredSeries = async (id: number) => {
  const tvSeries = await readShow(id, 'mark');
  return tvSeries?.firstAirDate && tvSeries.hasAired ? tvSeries : undefined;
};

/** Episode codes (`S01E02`) the viewer skipped: a scope mark leaves them */
type Skipped = ReadonlySet<string>;

// Read consistently, so a skip saved just before the press is seen
const skippedFor = async (userId: string, seriesId: number): Promise<Skipped> =>
  new Set<string>(
    (await getSeriesPrefs(userId, seriesId, { consistent: true })).skipped,
  );

type ScopeInput = Readonly<{
  skipped: Skipped;
  tvSeries: TvSeries;
  userId: string;
  watchProvider: Provider;
  when: WatchedWhen;
}>;

const fetchAiredSeason = async (
  tvSeriesId: number,
  seasonNumber: number,
): Promise<Season> => {
  const season = await seasonForMark(tvSeriesId, seasonNumber);

  if (
    !season?.numberOfAiredEpisodes ||
    !hasAiredAt(season.airDate, Date.now())
  ) {
    throw new SeasonNotAiredError(`Invalid season for ${tvSeriesId}`);
  }

  return season;
};

const seasonPuts = ({
  existingWatched,
  season,
  seasonNumber,
  skipped,
  tvSeries,
  userId,
  watchProvider,
  when,
}: ScopeInput &
  Readonly<{
    existingWatched: ReadonlyArray<Pick<WatchedItem, 'episodeNumber'>>;
    season: Season;
    seasonNumber: number;
  }>): WatchedPut[] => {
  const existingEpisodeNumbers = new Set(
    existingWatched.map((item) => item.episodeNumber),
  );
  const now = Date.now();
  return season.episodes
    .filter(
      (episode) =>
        hasAiredAt(episode.airDate, now) &&
        !existingEpisodeNumbers.has(episode.episodeNumber) &&
        !skipped.has(
          episodeCode({ episodeNumber: episode.episodeNumber, seasonNumber }),
        ),
    )
    .map((episode) => ({
      dateUnknown: when.dateUnknown,
      episode: {
        airDate: episode.airDate,
        episodeNumber: episode.episodeNumber,
        runtime: episode.runtime,
        seasonNumber,
        stillPath: episode.stillPath,
        title: episode.title,
      },
      // Only episodes not watched yet: a mark made here
      source: 'here' as const,
      tvSeries,
      userId,
      watchedAt: when.watchedAt,
      watchProvider,
    }));
};

const markSeason = async (
  input: ScopeInput & Readonly<{ seasonNumber: number }>,
) => {
  const [season, existingWatched] = await Promise.all([
    fetchAiredSeason(input.tvSeries.id, input.seasonNumber),
    getWatchedForSeason({
      seasonNumber: input.seasonNumber,
      tvSeriesId: input.tvSeries.id,
      userId: input.userId,
    }),
  ]);

  const puts = seasonPuts({ ...input, existingWatched, season });
  if (puts.length === 0) {
    return existingWatched;
  }
  return [...existingWatched, ...(await putWatchedItems(puts))];
};

const markTvSeries = async (input: ScopeInput) => {
  const { tvSeries, userId } = input;
  if (!tvSeries.seasons) {
    throw new NoSeasonsError(`No seasons found for ${tvSeries.id}`);
  }

  // Too many writes for one request: the web marks season by season instead
  if (tvSeries.numberOfAiredEpisodes > MAX_EPISODES_PER_SERIES_MARK) {
    throw new TooManyEpisodesError(
      `Too many episodes to mark at once (${tvSeries.numberOfAiredEpisodes}); mark seasons one by one`,
    );
  }

  const now = Date.now();
  const seasons = tvSeries.seasons.filter(
    (season) => season.seasonNumber > 0 && hasAiredAt(season.airDate, now),
  );

  // Fetch and validate every season before writing anything, so an invalid
  // season fails the whole request without a partial write
  const limit = createLimiter(TMDB_CONCURRENCY);
  const [airedSeasons, existingWatched] = await Promise.all([
    Promise.all(
      seasons.map(({ seasonNumber }) =>
        limit(async () => ({
          season: await fetchAiredSeason(tvSeries.id, seasonNumber),
          seasonNumber,
        })),
      ),
    ),
    getAllWatchedForTvSeries({ tvSeriesId: tvSeries.id, userId }),
  ]);

  const perSeason = airedSeasons.map(({ season, seasonNumber }) => {
    const existingForSeason = existingWatched.filter(
      (item) => item.seasonNumber === seasonNumber,
    );
    return {
      existingForSeason,
      puts: seasonPuts({
        ...input,
        existingWatched: existingForSeason,
        season,
        seasonNumber,
      }),
    };
  });

  // Written in one go, answered season by season: the watched ones first
  const written = await putWatchedItems(perSeason.flatMap(({ puts }) => puts));
  let offset = 0;
  return perSeason.flatMap(({ existingForSeason, puts }) => {
    const newForSeason = written.slice(offset, offset + puts.length);
    offset += puts.length;
    return [...existingForSeason, ...newForSeason];
  });
};
