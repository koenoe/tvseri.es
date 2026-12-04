import type {
  EpisodeCode,
  EpisodeRef,
  PausedChoice,
  StoppedAt,
  WaitSeason,
  WatchSource,
} from '@tvseri.es/schemas';

export type { EpisodeCode, EpisodeRef };

/** One watched episode as the store keeps it (the API's progress view). */
export type WatchRecord = Readonly<{
  /** Epoch ms; for "I don't remember" the moment it was marked. */
  watchedAt: number;
  /** "I don't remember" (Watched · don't remember when). */
  dateUnknown?: true;
  /** Minutes; 0 until the API answers for an optimistic mark. */
  runtime: number;
  /** Where it was watched ("Plex", "Disney+"), when the record carries it. */
  provider?: string;
  /** The import that wrote it: Undo of an unmark puts it back in there. */
  importId?: string;
  /** Where the record came from (a sync, Plex, an import, here), when known */
  source?: WatchSource;
}>;

/** What the store knows about a season (from `TvSeries.seasons`). */
export type SeasonInfo = Readonly<{
  seasonNumber: number;
  /** Announced episodes. */
  episodeCount: number;
  /** Aired episodes: the season's first `airedEpisodeCount`, in order. */
  airedEpisodeCount: number;
  /**
   * The season's first episode number; absent means 1. TMDB numbers some
   * shows on across seasons (Naruto Shippuden S2 = E33…E53).
   */
  firstEpisodeNumber?: number;
  /**
   * TMDB holds the season's place, undated (`isPlaceholderSeason`): listed,
   * but no episode of it counts in any total.
   */
  placeholder?: true;
  /**
   * Its air date has passed though no episode counts as aired (`startedFlag`):
   * it counts in the totals (`countedSeasons`), as any season with one aired
   */
  started?: true;
}>;

export type ListStatus = Readonly<{
  isFavorited: boolean;
  isWatchlisted: boolean;
}>;

export type MarkingPrefs = Readonly<{
  firstTrackingAnsweredAt: number | null;
  neverAskBefore: boolean;
  /** Wait for the full season, as stored (read through `waitingIn`) */
  waitSeason?: WaitSeason | null;
  /** Keep, Snooze or Stop (read through `isStopped`, `isSnoozed`); absent from an older seed */
  paused?: PausedChoice | null;
  /** When a snooze runs out (epoch ms), only with `'snooze'`: read it through `isSnoozed` */
  snoozedUntil?: number | null;
  /** Where the last stop was, kept after it ends (read through `stoppedAtOf`) */
  stoppedAt?: StoppedAt | null;
}>;

/** The server's truth about one show for the viewer. */
export type SeriesBase = Readonly<{
  seriesId: number;
  seasons: ReadonlyArray<SeasonInfo>;
  /**
   * No more episodes are coming (`isOver`, from the series): only then is
   * caught up Finished rather than Up to date
   */
  over: boolean;
  watched: Readonly<Record<EpisodeCode, WatchRecord>>;
  /** Sorted episode codes. */
  skipped: ReadonlyArray<EpisodeCode>;
  /** `null` while unknown (signed out, or the status read failed). */
  status: ListStatus | null;
  prefs: MarkingPrefs | null;
  /**
   * The viewer's read failed (signed in, marks unknown): controls draw a
   * quiet unavailable state and every command refuses the show until a
   * newer seed (the retry) replaces this one.
   */
  unavailable?: true;
}>;

/** A show's seasons and the viewer's marks: what progress is counted from */
export type SeriesMarks = Pick<SeriesBase, 'seasons' | 'skipped' | 'watched'>;

/** An optimistic change, applied on top of the base until the server answers. */
export type MarkingOp = Readonly<
  | { kind: 'mark'; records: Readonly<Record<EpisodeCode, WatchRecord>> }
  | { kind: 'unmark'; codes: ReadonlyArray<EpisodeCode> }
  | { kind: 'skip'; codes: ReadonlyArray<EpisodeCode> }
  | { kind: 'unskip'; codes: ReadonlyArray<EpisodeCode> }
  | { kind: 'list'; list: 'favorites' | 'watchlist'; value: boolean }
  | { kind: 'prefs'; patch: Partial<MarkingPrefs> }
>;

/**
 * What a page passes to seed the store (`SeedSeries`), straight from its
 * loaders: the season summary of `GET /series/:id`, plus, signed in,
 * `GET /user/:id/watched/series/:id?view=track` and `GET /me/series/:id/status`.
 */
export type SeriesSeed = Readonly<{
  seriesId: number;
  /**
   * Server time (epoch ms) taken before the viewer reads: orders seeds
   * against each other and against settled writes. Signed-out and
   * seasons-only seeds leave it out (they never replace a seeded show).
   */
  fetchedAt?: number;
  seasons: ReadonlyArray<SeasonInfo>;
  /** No more episodes are coming (`isOver`): read with the seasons, from the series */
  over: boolean;
  /** Signed in, but the viewer's reads failed: marks unknown (no `fetchedAt`). */
  unavailable?: true;
  watched?: ReadonlyArray<
    Readonly<{
      seasonNumber: number;
      episodeNumber: number;
      watchedAt: number;
      dateUnknown?: true;
      runtime?: number;
      watchProviderName?: string | null;
      importId?: string;
      /** Absent from an API older than History sources: `watchSourceOf` reads the rest */
      source?: WatchSource;
    }>
  >;
  status?: Readonly<{
    isFavorited: boolean;
    isWatchlisted: boolean;
    prefs: Readonly<{
      skipped: ReadonlyArray<EpisodeCode>;
      firstTrackingAnsweredAt: number | null;
      neverAskBefore: boolean;
      /** Absent from an API older than Wait for the full season */
      waitSeason?: WaitSeason | null;
      /** Absent from an API older than Stopped */
      paused?: PausedChoice | null;
      /** Absent from an API older than Snoozed */
      snoozedUntil?: number | null;
      stoppedAt?: StoppedAt | null;
    }>;
  }> | null;
}>;

/** A watched episode's state as every marking control draws it. */
export type EpisodeState = 'watched' | 'unknown' | 'skipped' | 'none';
