import * as v from 'valibot';

import {
  ConnectionCookieSchema,
  ConnectionLatestSchema,
  ConnectionStorageSchema,
} from '../connections';

/**
 * Connected apps in the app, over the same API calls as the web's Settings
 * (`settings/connected-apps`). Strict, like every app answer: fields are only
 * ever added.
 *
 * The web's card decides its own state, pill and lines from the status as it
 * draws (`apps/web/src/lib/connections`); the app is handed those decisions,
 * worded, and reads the status only for what depends on its own clock or its
 * viewer's choice (moments, the first sync's day).
 */

/** A sync run as the card reads it */
const AppConnectionSyncSchema = v.strictObject({
  /** Epoch ms: when the run was asked for. Its first minute polls faster */
  requestedAt: v.number(),
  /** Queued or running and not stalled: the card keeps reading the status */
  syncing: v.boolean(),
});

/** The status line's mark: a plain ring, a dashed one (waiting), the brand's dot */
const DOT = ['none', 'receiving', 'wait'] as const;

/** A closed card's pill: only what its status line doesn't say */
const PILL = ['connected', 'needs-you', 'sync-stopped'] as const;

/** One count of the sync row's line: its number (null: none is named) and the words after it */
const AppSyncCountSchema = v.strictObject({
  count: v.nullable(v.number()),
  words: v.string(),
});

/** The sync row's line, as the web's `syncLine` words it */
const AppSyncLineSchema = v.strictObject({
  counts: v.array(AppSyncCountSchema),
  /** The line's first words; null when the counts lead */
  lead: v.nullable(v.string()),
});

/** How a day of the How far back picker is found: back from today, the year's first, or where the last sync reached */
export const SinceBackSchema = v.variant('kind', [
  v.strictObject({
    count: v.pipe(v.number(), v.integer()),
    kind: v.literal('days'),
  }),
  v.strictObject({
    count: v.pipe(v.number(), v.integer()),
    kind: v.literal('months'),
  }),
  v.strictObject({ kind: v.literal('start-of-year') }),
  v.strictObject({ kind: v.literal('last-sync') }),
]);

/**
 * How far back, as the web's page asks it (`apps/web/src/lib/connections/
 * syncScope.ts`, `sinceScope`) and the app is handed it with its card: the
 * quick days, the day first shown and the lines. The rule is the server's,
 * so a change there is the app's; each day is still found on the client's
 * own clock, in its viewer's zone (`contract/rules/connected-apps`).
 */
export const AppSinceScopeSchema = v.strictObject({
  choices: v.array(
    v.strictObject({
      back: SinceBackSchema,
      id: v.string(),
      label: v.string(),
    }),
  ),
  /** The day shown before the member picks one */
  first: SinceBackSchema,
  /** The row's line for each choice: `{day}` is the day ("August 19, 2026"), `{count}` the episodes */
  lines: v.strictObject({
    everything: v.string(),
    everythingCounted: v.string(),
    lastSync: v.string(),
    since: v.string(),
  }),
});

/** A service's card (`ServicePanel` on the web) */
export const AppConnectionCardSchema = v.strictObject({
  /** A manual-sync service: when it may sync again (epoch ms); null when it may now */
  againAt: v.nullable(v.number()),
  /** A first sync not yet started: How far back is asked before Sync now */
  asksScope: v.boolean(),

  connected: v.boolean(),
  dot: v.picklist(DOT),
  /** How far back's line for Everything, where the history isn't one list */
  everything: v.nullable(v.string()),
  /**
   * A service this build may not know: everything its card says comes with
   * it, so the app draws such a card in neutral colours, where the web's
   * leaves it out (it has no tile for it)
   */
  id: v.string(),
  lastSyncedAt: v.nullable(v.number()),
  latest: v.nullable(ConnectionLatestSchema),
  /** TMDB's logo, as Settings' services carry it */
  logo: v.string(),
  /** Syncs only at Sync now (Disney+): its sign-in is read again each time */
  manualSync: v.boolean(),
  name: v.string(),
  pill: v.nullable(v.picklist(PILL)),
  profileName: v.nullable(v.string()),
  /** Null for a service whose reader stores no profile */
  profileTitle: v.nullable(v.string()),
  /** The reconnect block, once the service signed the session out */
  reconnect: v.string(),
  /** Before the first sync on a link made again: where the last one reached */
  resumeFrom: v.nullable(v.number()),
  /** How far back's definitions while a first sync is yet to start (`asksScope`); null otherwise */
  scope: v.nullable(AppSinceScopeSchema),
  /** Where the member signs in: "netflix.com" */
  site: v.string(),

  /** What the card shows: not connected, syncing as it should, waiting for its first sync, or signed out by the service */
  state: v.picklist(['none', 'on', 'signed-out', 'wait']),
  /** Epoch ms of the last sync, while the card is live */
  statusAt: v.nullable(v.number()),
  /** White while it syncs as it should; quiet otherwise */
  statusStrong: v.boolean(),
  /** The status line's words; a moment follows them when `statusAt` is set */
  statusText: v.string(),

  /** The setup steps while not connected: the app's Connect signs in itself */
  steps: v.array(v.string()),
  /** The last run stopped: the status line and the pill say so together */
  stopped: v.boolean(),
  sync: v.nullable(AppConnectionSyncSchema),
  syncLine: AppSyncLineSchema,
  /** Sync now shows: the first sync, or any of a manual-sync service's */
  syncNow: v.boolean(),
  /** Open entries in the review list, with those the last sync couldn't keep */
  toReview: v.number(),
  total: v.nullable(v.number()),
});

/** `GET /api/app/me/connections`: the page, in the cards' order */
export const AppConnectedAppsSchema = v.strictObject({
  lede: v.string(),
  /** Where "More you can connect" starts: the first card under it; the count when nothing is (the app cuts the list there) */
  more: v.pipe(v.number(), v.integer(), v.minValue(0)),
  /**
   * The service whose card opens on arrival when no link asked for one: the
   * first the viewer has to act on (the web's `appNeedingYou`); null when none
   */
  needingYou: v.nullable(v.string()),
  services: v.array(AppConnectionCardSchema),
  /** The Settings row's line: "Netflix connected", "BBC iPlayer signed out" */
  summary: v.string(),
});

export type AppConnectedApps = v.InferOutput<typeof AppConnectedAppsSchema>;
export type AppConnectionCard = v.InferOutput<typeof AppConnectionCardSchema>;
export type SinceBack = v.InferOutput<typeof SinceBackSchema>;
export type AppSinceScope = v.InferOutput<typeof AppSinceScopeSchema>;

const LinkCodeValueSchema = v.pipe(v.string(), v.regex(/^\d{4}$/));

/**
 * `POST /api/app/me/connections/link-code`: a code for this service, and
 * what the app needs to hand a session over with it (`CONNECTION_SIGN_IN`):
 * the page to open for the member, and where their session is read once
 * they signed in: its cookies on a domain, or its storage by a script the
 * server sends with the code, so the app carries nothing of any one service.
 */
export const AppLinkCodeSchema = v.strictObject({
  code: LinkCodeValueSchema,
  expiresAt: v.number(),
  signIn: v.strictObject({
    /** The cookies on this domain or a subdomain of it; null when the sign-in is in the site's storage */
    cookieDomain: v.nullable(v.string()),
    /** The cookie whose presence means signed in; null as above */
    sessionCookie: v.nullable(v.string()),
    storage: v.nullable(
      v.strictObject({
        origin: v.string(),
        /** The read, as a page on that origin runs it (`connectionStorageRead`) */
        read: v.strictObject({
          /** Each value as it stands in the sign-in table, bound to the script by name */
          arguments: v.record(v.string(), v.unknown()),
          /** Why the page may have nothing to read, in the app's own words */
          failed: v.strictObject({
            'no-profile': v.string(),
            'signed-out': v.string(),
            'test-read-failed': v.string(),
          }),
          script: v.pipe(v.string(), v.minLength(1)),
        }),
      }),
    ),
    url: v.string(),
  }),
});

export type AppLinkCode = v.InferOutput<typeof AppLinkCodeSchema>;

/**
 * `POST /api/app/me/connections/:service/link`: the session the app read,
 * with its code. The cookie fields are the API's link schema's; a client
 * that found no session sends nothing and says so on its own.
 */
export const AppConnectionLinkInputSchema = v.strictObject({
  code: LinkCodeValueSchema,
  cookies: v.array(ConnectionCookieSchema),
  storage: v.optional(ConnectionStorageSchema),
  /** The sync reads as the web view the session came from */
  userAgent: v.optional(v.string()),
});

/**
 * The link's answer. A refusal is a verdict, not a failed request: `notice`
 * says why, in the app's words. One object rather than a union per outcome,
 * so that a later server's additions stay additions.
 */
export const AppConnectionLinkReplySchema = v.strictObject({
  notice: v.nullable(v.string()),
  ok: v.boolean(),
  /** The profile the session was on, where the service has them; null otherwise */
  profile: v.nullable(v.string()),
  reason: v.nullable(
    v.picklist([
      'bad-code',
      'profile-changed',
      'rate-limited',
      'signed-out',
      'test-read-failed',
      'unavailable',
    ]),
  ),
});

export type AppConnectionLinkReply = v.InferOutput<
  typeof AppConnectionLinkReplySchema
>;

/** `POST …/sync`: `since` counts only for a first sync (the chosen day's start; null: everything) */
export const AppConnectionSyncInputSchema = v.strictObject({
  since: v.nullable(v.number()),
});

/** ...its answer: the run the API started, or the one already going (409) */
export const AppConnectionSyncReplySchema = v.strictObject({
  state: v.picklist(['queued', 'running']),
});

export type AppConnectionSyncReply = v.InferOutput<
  typeof AppConnectionSyncReplySchema
>;

/** `DELETE /api/app/me/connections/:service?remove=services`: where the service left the member's list (for Undo); null when it stayed */
export const AppConnectionDisconnectedSchema = v.strictObject({
  removedAt: v.nullable(v.number()),
});

export type AppConnectionDisconnected = v.InferOutput<
  typeof AppConnectionDisconnectedSchema
>;
