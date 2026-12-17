import * as v from 'valibot';

import { ConnectionServiceSchema } from './connection-service';
import {
  EpisodeOptionSchema,
  ImportBatchSchema,
  SeriesCandidateSchema,
} from './import';
import { PositiveIdSchema } from './positive-id';
import { RecentScrobbleSchema } from './webhook';

/**
 * Linking a streaming service to a viewer's account. The extension posts the
 * service's browser session to the public link route with a short-lived code
 * the viewer's Connected apps card minted. The code is the extension's only
 * proof: it never sees the tvseri.es session.
 */

/** Generous for a real jar (Netflix sets ~15), small enough to stay bounded */
const MAX_COOKIES = 100;

/**
 * The whole jar's serialised size. Sealed and base64'd it grows by about a
 * third, and the stored item must stay under DynamoDB's 400 KB item limit.
 */
const MAX_JAR_CHARS = 128 * 1024;

/**
 * One stored cookie of a service session. Lenient on purpose: one odd cookie
 * the service renews must not make the stored jar unreadable.
 */
export const ConnectionCookieSchema = v.object({
  // Hostnames top out at 253 characters
  domain: v.pipe(v.string(), v.maxLength(253)),
  expiresDate: v.nullable(v.number()),
  httpOnly: v.boolean(),
  name: v.pipe(v.string(), v.maxLength(256)),
  path: v.pipe(v.string(), v.maxLength(1024)),
  sameSite: v.nullable(v.pipe(v.string(), v.maxLength(32))),
  secure: v.boolean(),
  // Browsers cap a cookie at 4096 bytes, name and value together
  value: v.pipe(v.string(), v.maxLength(4096)),
});
export type ConnectionCookie = v.InferOutput<typeof ConnectionCookieSchema>;

/** RFC 6265's cookie-name: an HTTP token */
const COOKIE_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
/** RFC 6265's cookie-value: cookie-octets, bare or in double quotes */
const COOKIE_VALUE =
  /^(?:[\x21\x23-\x2B\x2D-\x3A\x3C-\x5B\x5D-\x7E]*|"[\x21\x23-\x2B\x2D-\x3A\x3C-\x5B\x5D-\x7E]*")$/;

/**
 * Whether a cookie fits a `Cookie` header per RFC 6265. Others are dropped
 * from a link rather than refusing it, so nothing stored can split a header;
 * the session cookies a read needs are always well formed.
 */
const fitsHeader = (cookie: Readonly<{ name: string; value: string }>) =>
  cookie.name.length <= 256 &&
  cookie.value.length <= 4096 &&
  COOKIE_NAME.test(cookie.name) &&
  COOKIE_VALUE.test(cookie.value);

const LinkCodeValueSchema = v.pipe(v.string(), v.regex(/^\d{4}$/));

/** Printable ASCII, no spaces: what a header carries as is */
const HeaderTokenSchema = (max: number) =>
  v.pipe(
    v.string(),
    v.minLength(1),
    v.maxLength(max),
    v.regex(/^[\x21-\x7E]+$/),
  );

/**
 * A session a service keeps in its site's own storage, not in cookies
 * (Disney+). The server can't renew it (Disney's token service refuses data
 * centres), so the extension renews it in the site's tab (or takes the
 * site's own while it has long enough left) and sends only that access
 * token (a few hours' worth; the server reads its expiry off the token) and
 * what the site said of the session: its country (the catalogue's market;
 * null: unsaid) and whether the profile is a kids one. The refresh token
 * never leaves the browser.
 */
export const ConnectionStorageSchema = v.object({
  // A signed JWT, about 2 KB: room to grow, still bounded
  accessToken: HeaderTokenSchema(16_384),
  country: v.nullable(v.pipe(v.string(), v.regex(/^[A-Z]{2}$/))),
  kids: v.boolean(),
  profileId: HeaderTokenSchema(128),
});

/**
 * Why the extension had no session to send for a service kept in its
 * site's storage: posted in its place (no session, no secret), so the
 * server sees renewals that fail in the browser
 */
const BROWSER_LINK_FAILURES = [
  'no-profile',
  'signed-out',
  'site-not-loaded',
  'test-read-failed',
] as const;
export type ConnectionStorage = v.InferOutput<typeof ConnectionStorageSchema>;

export const ConnectionLinkRequestSchema = v.object({
  code: LinkCodeValueSchema,
  cookies: v.pipe(
    v.array(ConnectionCookieSchema),
    v.transform((cookies) => cookies.filter(fitsHeader)),
    v.maxLength(MAX_COOKIES),
    v.check(
      (cookies) => JSON.stringify(cookies).length <= MAX_JAR_CHARS,
      'The cookie jar is too large',
    ),
  ),
  /** Why the browser had no session for the storage, sent in its place */
  failed: v.optional(v.picklist(BROWSER_LINK_FAILURES)),
  /** A service whose session isn't in cookies sends it here, its jar empty */
  storage: v.optional(ConnectionStorageSchema),
  /**
   * The sync reads as this browser, which a service may have tied the session
   * to. A failure report (`failed`, an empty jar) has none.
   */
  userAgent: v.optional(
    v.pipe(
      v.string(),
      v.minLength(1),
      v.maxLength(512),
      // Printable ASCII: what a header carries as is
      v.regex(/^[\x20-\x7E]+$/),
    ),
  ),
});

/**
 * `POST /me/connections/:service/link`: the app's link, by the member's own
 * token, so with no code; the session as the extension sends it
 */
export const ConnectionMemberLinkRequestSchema = v.strictObject(
  // Cookie services only: the app links no site storage (Disney+ links
  // through the extension's code)
  v.omit(ConnectionLinkRequestSchema, ['code', 'failed', 'storage']).entries,
);

/**
 * Sync now's body. `since` counts only for a connection's first sync: the
 * chosen day's start (epoch ms), or null for the whole history. No body:
 * the run reads as it would by itself.
 */
export const ConnectionSyncRequestSchema = v.object({
  since: v.nullable(
    v.pipe(
      v.number(),
      v.integer(),
      v.minValue(0),
      v.check((since) => since <= Date.now(), 'How far back is in the future'),
    ),
  ),
});

export type ConnectionSyncRequest = v.InferOutput<
  typeof ConnectionSyncRequestSchema
>;

/**
 * `POST /me/connections/link-code`: a code links only this service. `sync`
 * (a manual service's Sync now): the link it makes also runs the sync, with
 * Sync now's body (`since` counts only for the first sync).
 */
export const LinkCodeRequestSchema = v.object({
  service: ConnectionServiceSchema,
  sync: v.optional(ConnectionSyncRequestSchema),
});

/**
 * `DELETE /me/connections/link-code`: the code a card cancels. Only that
 * one goes, so one card's Cancel never kills another card's newer code.
 */
export const LinkCodeCancelRequestSchema = v.object({
  code: LinkCodeValueSchema,
});

/** How long a minted link code lives; the extension keeps a request as long */
export const LINK_CODE_LIFETIME_MS = 5 * 60_000;

/**
 * A minted link code: five minutes, single use, bound to the viewer, and
 * only one live per viewer (a new one revokes the last).
 */
export const LinkCodeSchema = v.object({
  code: LinkCodeValueSchema,
  expiresAt: v.number(),
});
export type LinkCode = v.InferOutput<typeof LinkCodeSchema>;

/**
 * The link route's answer. `bad-code` covers unknown, expired, used and
 * other-service codes; the web's forward adds its own `rate-limited` and
 * `unavailable`. `profile-changed`: a Sync now's link read another profile
 * than the connected one (a sync never switches profiles).
 */
export const ConnectionLinkReplySchema = v.union([
  v.object({ ok: v.literal(true), profile: v.nullable(v.string()) }),
  v.object({
    ok: v.literal(false),
    reason: v.picklist([
      'bad-code',
      'profile-changed',
      'rate-limited',
      'signed-out',
      'test-read-failed',
      'unavailable',
    ]),
  }),
]);
export type ConnectionLinkReply = v.InferOutput<
  typeof ConnectionLinkReplySchema
>;

/** `POST /connections/:service/link/check`: checks a code without spending it */
export const ConnectionLinkCheckRequestSchema = v.object({
  code: LinkCodeValueSchema,
});

/**
 * Whose account a code links to, shown before Continue: a code someone else
 * sent would link the viewer's history to their account. A `bad-code` counts
 * as a failed link attempt.
 */
export const ConnectionLinkCheckReplySchema = v.union([
  v.object({ ok: v.literal(true), username: v.string() }),
  v.object({
    ok: v.literal(false),
    reason: v.picklist(['bad-code', 'rate-limited', 'unavailable']),
  }),
]);

/** The newest entry of the viewing history */
export const ConnectionLatestSchema = v.object({
  episodeTitle: v.nullable(v.string()),
  title: v.string(),
  /** Epoch milliseconds, as the service dates it */
  watchedAt: v.number(),
});
export type ConnectionLatest = v.InferOutput<typeof ConnectionLatestSchema>;

/** Netflix leaves fields out or sends them oddly: read those as absent */
const optionalOrAbsent = <T extends v.GenericSchema>(schema: T) =>
  v.fallback(v.optional(schema), undefined);

/**
 * One entry of Netflix's `viewingActivity`. A film has no `series`;
 * `movieID` is the title's own id (the episode's, for an episode), which the
 * sync remembers entries by. `seasonDescriptor` may be localised.
 */
export const NetflixViewedItemSchema = v.object({
  /** Epoch milliseconds */
  date: v.number(),
  episodeTitle: optionalOrAbsent(v.string()),
  movieID: v.number(),
  seasonDescriptor: optionalOrAbsent(v.string()),
  // A number (the show's id) everywhere seen so far; a flag is read alike
  series: optionalOrAbsent(v.union([v.number(), v.boolean()])),
  seriesTitle: optionalOrAbsent(v.string()),
  title: v.string(),
});
export type NetflixViewedItem = v.InferOutput<typeof NetflixViewedItemSchema>;

/** Whether the service still accepts the stored session */
export const CONNECTION_STATUSES = ['ok', 'signed-out'] as const;

const CONNECTION_SYNC_STATES = ['queued', 'running', 'ok', 'failed'] as const;

/**
 * Why a sync failed. `changed`: the history changed shape; `rate-limited`
 * also covers 5xx and timeouts.
 */
export const CONNECTION_SYNC_ERRORS = [
  'signed-out',
  // The session now reads another profile than the one linked
  'profile-changed',
  'changed',
  'rate-limited',
  'failed',
  /**
   * A manual-sync service's access token ran out before the run finished:
   * not a fault, and not signed out. The next Sync now carries on from it
   */
  'expired',
] as const;
export type ConnectionSyncError = (typeof CONNECTION_SYNC_ERRORS)[number];

/**
 * A sync run as the card shows it; parsing the stored run through this drops
 * the API's bookkeeping
 */
export const ConnectionSyncRunSchema = v.object({
  error: v.nullable(v.picklist(CONNECTION_SYNC_ERRORS)),
  /** Entries that were films: counted, never written */
  films: v.number(),
  /** Epoch ms; null while it runs */
  finishedAt: v.nullable(v.number()),
  /**
   * Matches skipped because the viewer said the title is not that show
   * (`NotThisShow`): counted, never written nor kept for review. Absent on
   * runs from before
   */
  notThisShow: v.optional(v.number(), 0),
  /** Epoch ms */
  requestedAt: v.number(),
  /**
   * The first sync's "How far back": the chosen day's start (epoch ms), null
   * for Everything; absent on the runs after it
   */
  since: v.optional(v.nullable(v.number())),
  /** Episodes already in the history: their dates kept */
  skipped: v.number(),
  state: v.picklist(CONNECTION_SYNC_STATES),
  /** Entries this sync added to the review list */
  unresolved: v.number(),
  /** Entries past the review list's cap: counted only */
  unresolvedOverflow: v.number(),
  /** New episodes written */
  written: v.number(),
});

const ConnectionSyncSummarySchema = v.object({
  ...ConnectionSyncRunSchema.entries,
  /**
   * Quiet past the API's stale limit: the run is dead, and Sync now may start
   * the next one, which carries on from it
   */
  stalled: v.boolean(),
});

const ConnectionSummarySyncSchema = v.object({
  ...ConnectionSyncSummarySchema.entries,
  /** Queued by the nightly cron, not Sync now */
  nightly: v.optional(v.boolean(), false),
});

/** One linked service's summary for Home (`GET /me/connections`) */
export const ConnectionSummarySchema = v.object({
  lastSyncedAt: v.nullable(v.number()),
  profileName: v.nullable(v.string()),
  /** Before the first sync on a connection linked again: where the last one reached */
  resumeFrom: v.optional(v.nullable(v.number())),
  service: ConnectionServiceSchema,
  status: v.picklist(CONNECTION_STATUSES),
  sync: v.nullable(ConnectionSummarySyncSchema),
  /** The history's length, where the service says it */
  total: v.optional(v.nullable(v.number())),
  unresolvedCount: v.number(),
});
export type ConnectionSummary = v.InferOutput<typeof ConnectionSummarySchema>;

export const ConnectionSummaryListSchema = v.object({
  connections: v.array(ConnectionSummarySchema),
});
export type ConnectionSummaryList = v.InferOutput<
  typeof ConnectionSummaryListSchema
>;

/** What a service's card in Connected apps shows */
export const ConnectionStatusSchema = v.object({
  connected: v.boolean(),
  /** When the sync last ran to the end; null until the first sync */
  lastSyncedAt: v.nullable(v.number()),
  latest: v.nullable(ConnectionLatestSchema),
  profileName: v.nullable(v.string()),
  /**
   * The latest episodes the sync wrote, newest first (≤ 5); CSV imports
   * are not in it
   */
  recent: v.array(RecentScrobbleSchema),
  /**
   * Before the first sync on a connection linked again: where the last
   * connection's sync reached, the default "Since" (null: none kept)
   */
  resumeFrom: v.optional(v.nullable(v.number()), null),
  /** Null when not connected */
  status: v.nullable(v.picklist(CONNECTION_STATUSES)),
  /** Null until the first sync is asked for */
  sync: v.nullable(ConnectionSyncSummarySchema),
  total: v.nullable(v.number()),
  /** Open entries in the review list */
  unresolvedCount: v.number(),
  /**
   * Every episode the sync wrote with a watch date in the last 8 days,
   * newest first (≤ 200), for the browser's last-seven-days graph
   */
  week: v.array(RecentScrobbleSchema),
});
export type ConnectionStatus = v.InferOutput<typeof ConnectionStatusSchema>;

/**
 * `DELETE /me/connections/:service?remove=services`: the service also left
 * the member's list, from this place (0-based, for Undo); null when it
 * wasn't in it
 */
export const ConnectionDisconnectedSchema = v.object({
  removedAt: v.nullable(v.pipe(v.number(), v.integer(), v.minValue(0))),
});

export type ConnectionDisconnected = v.InferOutput<
  typeof ConnectionDisconnectedSchema
>;

const ImportCellSchema = v.union([v.string(), v.number()]);

const EpisodeNumberSchema = v.object({
  episodeNumber: v.number(),
  seasonNumber: v.number(),
});

/**
 * A synced entry the matcher couldn't settle, kept for the review list, or
 * (`looks-watched`) an episode the service never saw finished though a later
 * one was started after it: a suggestion only the viewer confirms.
 * `key` is the entry's id at the service, which resolve and dismiss take.
 */
export const ConnectionUnresolvedSchema = v.object({
  /** `looks-watched`: the nearest later episode started after it */
  after: v.optional(EpisodeNumberSchema),
  /** `ambiguous`: the series to pick from (best first, ≤ 4) */
  candidates: v.optional(v.array(SeriesCandidateSchema)),
  /** `looks-watched`: the episode it matched */
  episode: v.optional(EpisodeOptionSchema),
  /** `episode-not-found`: the series' episodes to pick from (≤ 60) */
  episodes: v.optional(v.array(EpisodeOptionSchema)),
  key: v.string(),
  kind: v.picklist([
    'ambiguous',
    'series-not-found',
    'episode-not-found',
    'looks-watched',
  ]),
  row: v.object({
    episode: ImportCellSchema,
    season: ImportCellSchema,
    title: v.string(),
  }),
  /** `episode-not-found` and `looks-watched`: the series it matched */
  series: v.optional(SeriesCandidateSchema),
  /** Epoch ms */
  watchedAt: v.number(),
});
export type ConnectionUnresolved = v.InferOutput<
  typeof ConnectionUnresolvedSchema
>;

export const ConnectionUnresolvedPageSchema = v.object({
  items: v.array(ConnectionUnresolvedSchema),
  /** Pass back as `?cursor=` for the next page; null on the last */
  nextCursor: v.nullable(v.string()),
});
export type ConnectionUnresolvedPage = v.InferOutput<
  typeof ConnectionUnresolvedPageSchema
>;

/**
 * A review-list key, also the list's page cursor. Never a `#`: the key ends
 * the stored sort key (`UNRESOLVED#{service}#{key}`).
 */
export const UnresolvedKeySchema = v.pipe(v.string(), v.regex(/^[\w-]{1,64}$/));

/** Keys one resolve or dismiss call takes */
export const UNRESOLVED_KEYS_PER_CALL = 100;

const UnresolvedKeysSchema = v.pipe(
  v.array(UnresolvedKeySchema),
  v.minLength(1),
  v.maxLength(UNRESOLVED_KEYS_PER_CALL),
);

/** The review list's groups, as Skip all takes them */
export const UNRESOLVED_GROUPS = [
  'ambiguous',
  'not-found',
  'looks-watched',
] as const;
export type UnresolvedGroup = (typeof UNRESOLVED_GROUPS)[number];

/**
 * A review list's fix or Skip, as the web's card and the native app send it
 * (the web's actions, the app's routes). One covers a summed-up group: a
 * few API calls' worth.
 */
const REVIEW_KEYS_PER_ACTION = 500;

const ReviewCellSchema = v.union([
  v.pipe(v.string(), v.maxLength(1000)),
  v.number(),
]);
const ReviewIdSchema = v.pipe(v.number(), v.integer(), v.minValue(1));
const NumberInSeasonSchema = v.pipe(v.number(), v.integer(), v.minValue(0));

/**
 * An entry as the list sent it back. Re-sent rather than read again: the API
 * lists the review entries only by page, and it closes only keys that are
 * the viewer's own, so a doctored row can at most mark an episode the
 * viewer could mark by hand.
 */
export const ReviewEntrySchema = v.object({
  key: UnresolvedKeySchema,
  row: v.object({
    episode: ReviewCellSchema,
    season: ReviewCellSchema,
    title: v.pipe(v.string(), v.maxLength(1000)),
  }),
  watchedAt: v.pipe(v.number(), v.integer(), v.minValue(0)),
});
export type ReviewEntry = v.InferOutput<typeof ReviewEntrySchema>;

export const ReviewPickSchema = v.variant('kind', [
  v.object({ kind: v.literal('series'), seriesId: ReviewIdSchema }),
  v.object({
    episodeNumber: NumberInSeasonSchema,
    kind: v.literal('episode'),
    seasonNumber: NumberInSeasonSchema,
    seriesId: ReviewIdSchema,
  }),
]);
export type ReviewPick = v.InferOutput<typeof ReviewPickSchema>;

export const ReviewResolveInputSchema = v.object({
  entries: v.pipe(
    v.array(ReviewEntrySchema),
    v.minLength(1),
    v.maxLength(REVIEW_KEYS_PER_ACTION),
  ),
  pick: ReviewPickSchema,
});

export const ReviewDismissInputSchema = v.object({
  keys: v.pipe(
    v.array(UnresolvedKeySchema),
    v.minLength(1),
    v.maxLength(REVIEW_KEYS_PER_ACTION),
  ),
});

/** The next page's cursor (the API's last key); null reads the first page again */
export const ReviewCursorSchema = v.nullable(UnresolvedKeySchema);

/** `POST …/unresolved/dismiss-all?group=`: one group, or all when absent */
export const ConnectionDismissAllQuerySchema = v.object({
  group: v.optional(v.picklist(UNRESOLVED_GROUPS)),
});

/** `POST /me/connections/:service/unresolved/dismiss` */
export const ConnectionDismissRequestSchema = v.object({
  keys: UnresolvedKeysSchema,
});

/**
 * `POST /me/connections/:service/unresolved/resolve`: writes the picked
 * episodes as the sync would; the entries leave the list for good
 */
export const ConnectionResolveRequestSchema = v.object({
  items: ImportBatchSchema,
  keys: UnresolvedKeysSchema,
});

/**
 * A remembered wrong match (HS States 4): this service's title is not this
 * show, so the service's later syncs skip that match. Kept across a
 * Disconnect, deleted with the account.
 */
const NotThisShowTitleSchema = v.pipe(
  v.string(),
  v.minLength(1),
  v.maxLength(200),
  v.excludes('#'),
);

export const NotThisShowSchema = v.object({
  /** When it was remembered (epoch ms) */
  at: v.number(),
  /** The TMDB show the title is not */
  seriesId: v.number(),
  /** The title as the service wrote it */
  serviceTitle: v.string(),
  /** The title as the matcher reads it: what Forget names */
  title: NotThisShowTitleSchema,
});
export type NotThisShow = v.InferOutput<typeof NotThisShowSchema>;

/**
 * `GET /me/connections/:service/not-this-show` (newest first), and what
 * `POST` remembered
 */
export const NotThisShowListSchema = v.object({
  items: v.array(NotThisShowSchema),
});
export type NotThisShowList = v.InferOutput<typeof NotThisShowListSchema>;

/**
 * `POST /me/connections/:service/not-this-show`: the show the service's
 * titles that matched it are not. 201 with the remembered titles; 404 when
 * no title is known for it
 */
export const NotThisShowRequestSchema = v.object({
  seriesId: PositiveIdSchema,
});

/** `DELETE /me/connections/:service/not-this-show?seriesId=&title=`: Forget */
export const NotThisShowForgetQuerySchema = v.object({
  seriesId: v.pipe(v.string(), v.regex(/^[1-9]\d{0,9}$/), v.transform(Number)),
  title: NotThisShowTitleSchema,
});
