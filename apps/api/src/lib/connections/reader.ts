import type {
  ConnectionCookie,
  ConnectionLatest,
  ConnectionStorage,
  ImportRow,
  WatchProvider,
} from '@tvseri.es/schemas';

/**
 * One module per service. A reader only sees the plaintext session; KMS stays
 * with the link route and the sync loop.
 */

/**
 * Stored for a session with no profile to keep (iPlayer reads whichever
 * child's or the adult's is active; Apple TV+ has none) or that doesn't
 * say which (Prime Video). Stored on connections: never change it.
 */
export const NO_PROFILE = 'default';

/**
 * Busy lookups (a title's own page) on one page before the reader stops
 * asking: that many is the service being down, not one title
 */
export const MAX_FAILED_LOOKUPS = 3;

/**
 * - `signed-out`: only the service's own word on the session (its sign-in
 *   page, its refusal of the token), never a timeout, a title's page, an
 *   edge's 403 or a refused app key; linking again fixes it
 * - `unavailable`: busy or down, twice; the sync tries later
 * - `changed`: an answer not in the service's own shape
 * - `read-failed`: any other refusal
 */
export type ReadFailureReason =
  | 'changed'
  /**
   * A manual-sync service's handed-over token ran out (or was refused): not
   * signed out, as only the member's next Sync now renews it
   */
  | 'expired'
  /** Signed in, but the service only lists its titles for a subscriber */
  | 'no-subscription'
  /** The session now reads another profile than the linked one */
  | 'profile-changed'
  | 'read-failed'
  | 'signed-out'
  | 'unavailable';

export type ReadFailure = Readonly<{
  /**
   * `unavailable` for a title's lookup: the titles busy on the page (the
   * sync counts the runs each was busy on, `StoredSync.busy`)
   */
  busy?: ReadonlyArray<string>;
  ok: false;
  reason: ReadFailureReason;
  /** An `unavailable` service's `Retry-After`; the sync waits that long instead of its own pause */
  retryAfterSeconds?: number;
}>;

export type HistoryEntry = Readonly<{
  /** The service's own id for the entry: the review list remembers it by this */
  key: string;
  /**
   * Its show named by a guess (Paramount+'s URL name): kept for review even
   * when it matches, never written by a sync or its re-check
   */
  guessed?: true;
  /**
   * Marked watched by hand in the service's app (Apple TV): dated when it was
   * marked, not watched, so it never moves where the next sync starts
   */
  marked?: true;
  /**
   * Null for a film: counted, never written or kept for review. On an
   * unfinished entry, set only when the service's own progress says where
   * it stopped (null: unknown), and used only to suggest it. Progress that
   * could be read another time (a busy lookup) fails the page instead, but
   * for a title in `readPast`: a run reads past an unknown entry, and later
   * runs stop before it
   */
  row: ImportRow | null;
  /**
   * Played but not to the end: never written or counted, at most suggested
   * for review once a later episode was started after it (./unfinished.ts)
   */
  unfinished?: true;
  /** Epoch ms */
  watchedAt: number;
}>;

/** A show of the service's own, and its latest play (epoch ms) */
export type ShowPlayed = Readonly<{ at: number; id: string }>;

export type HistoryPage = Readonly<{
  /** Titles whose lookups answered on the page: a busy run of theirs is over */
  answered?: ReadonlyArray<string>;
  /** Newest first */
  entries: ReadonlyArray<HistoryEntry>;
  /** Entries not in the service's documented shape: left out, counted */
  invalid: number;
  /**
   * iPlayer's pages hold unfinished plays, so a page can be empty with more
   * after it. Unset, an empty page is the end.
   */
  more?: boolean;
  /**
   * A catalogue sweep's shows with plays, the whole sweep's on every page:
   * the sync remembers them for the nights after (`SweepPlan.shows`)
   */
  shows?: ReadonlyArray<ShowPlayed>;
}>;

/**
 * What a run asks of a service with no list of plays (HBO Max, Disney+),
 * read title by title from the market's catalogue. Every title on a first
 * sync, a Sync now and a member's weekly night; on the other nights only
 * the titles a play could have landed on, so a member's night costs in
 * proportion to their own viewing (./candidates.ts).
 */
export type SweepPlan = Readonly<{
  full: boolean;
  /** Titles first listed at or after this are asked about (null: every title) */
  newSince: number | null;
  /** The service's shows the member played lately: every title of theirs is asked about */
  shows: ReadonlyArray<string>;
  /**
   * The member's watchlist and In progress on tvseri.es, by title: a show
   * the service names so is asked about whole
   */
  titles: ReadonlyArray<string>;
}>;

/** A run with no plan reads everything */
export const FULL_SWEEP: SweepPlan = {
  full: true,
  newSince: null,
  shows: [],
  titles: [],
};

/**
 * An opaque-cursor history's position (Prime Video). Stored with each
 * checkpoint, so a resumed run reads on instead of walking there.
 */
export type PageCursor = Readonly<{ page: number; token: string }>;

export type ReadPageOptions = Readonly<{
  /**
   * At or before the page asked for. `null`: no page after the last one read.
   * Absent: walk from the first page.
   */
  from?: PageCursor | null;
  /** Whether the step may make another request (a walk to the page stops when not) */
  hasTime: () => boolean;
  /**
   * Titles busy on too many runs in a row: when busy again, their plays are
   * read past (logged), so one broken title can't hold the sync up for good
   */
  readPast?: ReadonlySet<string>;
  /**
   * The sync's cut-off (epoch ms; null or absent: none). The sync ends at
   * the first entry before it and uses nothing from there on, so a reader
   * skips its extra reads (progress, a title's page) for those entries,
   * yet still hands out at least one, without a row, to end the run on
   */
  stopBefore?: number | null;
}>;

/** Before the sync's cut-off: the run ends at the first such entry */
export const isPastCutoff = (
  watchedAt: number,
  stopBefore: number | null | undefined,
) => stopBefore != null && watchedAt < stopBefore;

/**
 * An open that failed after the service renewed the session on the way
 * (HBO Max's bootstrap, a cookie Netflix or Amazon rotated): the renewal,
 * for the sync to store all the same
 */
export type OpenFailure = ReadFailure & Readonly<{ secret?: string }>;

/** `failure`, carrying `renewed` when the open renewed the stored session */
export const openFailure = (
  failure: ReadFailure,
  stored: string,
  renewed: string,
): OpenFailure =>
  renewed === stored ? failure : { ...failure, secret: renewed };

export type PageRead =
  | Readonly<{
      ok: true;
      page: HistoryPage;
      /** Absent for a service whose pages are numbered */
      next?: PageCursor | null;
    }>
  /** Out of time walking to the page: how far it got, for the next step */
  | Readonly<{
      ok: true;
      /**
       * Nothing kept for the next step, which starts the walk over (a
       * history built whole each step): one that never gets there is a
       * service too slow to read
       */
      stalled?: true;
      walking: PageCursor;
    }>;

export type HistorySession = Readonly<{
  /** Page `page` (from 0), newest first; an empty page is the end unless it says `more` */
  readPage: (
    page: number,
    options?: ReadPageOptions,
  ) => Promise<PageRead | ReadFailure>;
  /** The service may renew the session on any read */
  secret: string;
}>;

export type LinkedSession = Readonly<{
  /**
   * When a session handed over for a while runs out (epoch ms): a
   * manual-sync service's, stored beside it
   */
  expiresAt?: number;
  ok: true;
  /** The newest entry, for the card's overview before the first sync */
  latest: ConnectionLatest | null;
  profileId: string;
  profileName: string | null;
  secret: string;
  /** The history's size, when the service says */
  total: number | null;
}>;

export type ServiceReader = Readonly<{
  label: string;
  /**
   * Proves the browser's session works before anything is stored. `storage`
   * only for a service that keeps its session in the site's storage
   * (Disney+); the others read their jar.
   */
  link: (
    cookies: ReadonlyArray<ConnectionCookie>,
    storage?: ConnectionStorage,
  ) => Promise<LinkedSession | ReadFailure>;
  open: (
    secret: string,
    profileId: string,
    /** Read only by a catalogue sweep (HBO Max, Disney+) */
    plan?: SweepPlan,
  ) => Promise<Readonly<{ ok: true; session: HistorySession }> | OpenFailure>;
  /**
   * `candidates`: a nightly run asks only where a play since the last sync
   * can be, and the whole history once a week (./candidates.ts), for a
   * service whose whole history costs every member the same each night
   * (HBO Max's market, about 200 requests). Absent: the history every night
   */
  nightly?: 'candidates';
  /** Where the synced episodes (and review picks) say they were watched */
  watchProvider: WatchProvider;
}>;
