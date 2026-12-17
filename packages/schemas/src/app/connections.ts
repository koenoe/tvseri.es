import * as v from 'valibot';

import { ConnectionServiceSchema } from '../connection-service';
import {
  ConnectionCookieSchema,
  ConnectionStorageSchema,
} from '../connections';
import { AppConnectionReviewSchema } from './connectionReview';
import {
  AppBrandColoursSchema,
  AppMomentSchema,
  AppPassPosterSchema,
} from './lineParts';

/**
 * Connected apps in the native app: the web's page (`settings/connected-apps`)
 * decided on the server and handed over worded, so a change to a rule or a
 * word is the server's alone. Strict, like every app answer. Moments ride as
 * instants: the app words them by `contract/rules/relative-date`.
 */

/** A closed card's pill: only what its status line doesn't say */
const AppConnectionPillSchema = v.strictObject({
  /**
   * `connected`: the brand's fill; `warning`: the member should look;
   * `unavailable`: the app can't connect it (Disney+: the extension does)
   */
  tone: v.picklist(['connected', 'unavailable', 'warning']),
  word: v.string(),
});

/**
 * What the app's sign-in for a service needs (`CONNECTION_SIGN_IN`): the
 * page to open, how the web view presents itself there, where the session
 * is read once the member presses Done, and the sign-in's words
 */
const AppConnectionSignInSchema = v.strictObject({
  /** The session's cookies sit on this domain or a subdomain of it */
  cookieDomain: v.string(),
  /** The cookie whose presence means signed in */
  sessionCookie: v.string(),
  /** The page the member signs in on */
  url: v.string(),
  /** The web view's user agent there: the sync reads as the same browser */
  userAgent: v.string(),
  words: v.strictObject({
    /** Over the page while the member signs in */
    hint: v.string(),
    /** While the link is made */
    linking: v.string(),
    /** Done pressed with no session in the page */
    notSignedIn: v.string(),
    /** The sign-in's title: "Connect Netflix" */
    title: v.string(),
  }),
});

/** How a quick day is found (`sinceDefinitions`): the app finds it on the phone's calendar */
export const AppSinceBackSchema = v.variant('kind', [
  v.strictObject({
    count: v.pipe(v.number(), v.integer(), v.minValue(1)),
    kind: v.literal('days'),
  }),
  v.strictObject({
    count: v.pipe(v.number(), v.integer(), v.minValue(1)),
    kind: v.literal('months'),
  }),
  v.strictObject({ kind: v.literal('start-of-year') }),
  /** Where the last sync reached; three months back without one */
  v.strictObject({ kind: v.literal('last-sync') }),
]);
export type AppSinceBack = v.InferOutput<typeof AppSinceBackSchema>;

/**
 * A first sync's How far back (`ServiceScopeRow`): only while the first
 * sync is still to start. Since a day (the day first shown, or one picked)
 * or Everything; the days are the phone's own, at their start.
 */
const AppSinceScopeSchema = v.strictObject({
  /** The picker's quick days */
  choices: v.array(
    v.strictObject({
      back: AppSinceBackSchema,
      id: v.string(),
      label: v.string(),
    }),
  ),
  /** The service's own line for Everything, where its history isn't one list */
  everything: v.nullable(v.string()),
  /** The day shown before the member picks one */
  first: AppSinceBackSchema,
  /** The row's line per choice: `{day}` the day written out, `{count}` the episodes */
  lines: v.strictObject({
    everything: v.string(),
    everythingCounted: v.string(),
    lastSync: v.string(),
    since: v.string(),
  }),
  /** Where the last sync on an earlier link reached; null for none */
  resumeFrom: v.nullable(v.number()),
  /** The history's length, for Everything's line; null when not known */
  total: v.nullable(v.number()),
  words: v.strictObject({
    /** The day button's label for VoiceOver: `{day}` its day */
    change: v.string(),
    everything: v.string(),
    /** The day picker: its title, its line, and the quick days' heading */
    picker: v.strictObject({
      from: v.string(),
      message: v.string(),
      title: v.string(),
    }),
    since: v.string(),
    /** The row's title: "How far back" */
    title: v.string(),
  }),
});

/** A card's status line, under its name */
const AppStatusLineSchema = v.strictObject({
  /** Words after the moment (" · Robin"); null for none */
  after: v.nullable(v.string()),
  /** The moment worded after `text` on the app's clock (`at` style); null for none */
  at: v.nullable(v.number()),
  /**
   * The mark before the text: a ring (`none`), a dashed ring (`wait`),
   * the brand's dot (`receiving`), a stop square (`paused`), a short bar
   * (`dash`, can't connect here), the brand's dot pulsing (`running`, a
   * run under way) and the fault's mark (`need`: signed out, a refused
   * Plex URL); one rule, `passDot`
   */
  dot: v.picklist([
    'dash',
    'need',
    'none',
    'paused',
    'receiving',
    'running',
    'wait',
  ]),
  /** White while data flows as it should; quiet otherwise */
  strong: v.boolean(),
  text: v.string(),
});

/**
 * A pass's last watched (Plex's last scrobble): the newest episode it
 * marked, with its series' poster. On a signed-out pass it is the line
 * "{heading} · {title} · {at}"
 */
const AppPassLastWatchedSchema = v.strictObject({
  /** `day-first`: "Today, 11:00" */
  at: AppMomentSchema,
  /** "S01E03"; null where the service named no episode */
  code: v.nullable(v.string()),
  /** With `season`, the episode `code` words; null with no code */
  episode: v.nullable(v.number()),
  episodeTitle: v.nullable(v.string()),
  /** The overline: "Last watched", "Last scrobble" */
  heading: v.string(),
  poster: v.nullable(v.string()),
  season: v.nullable(v.number()),
  seriesId: v.nullable(v.number()),
  title: v.string(),
});

/**
 * A live pass's week: every mark of the last eight days, newest first, as
 * instants the client buckets into the seven days ending today on its own
 * calendar (`contract/rules/week-bars/`)
 */
const AppPassWeekSchema = v.strictObject({
  marks: v.array(v.number()),
  /** "Your week on Netflix" */
  title: v.string(),
});

/** A destructive action behind a question, and its toast once done */
const AppConfirmedActionSchema = v.strictObject({
  confirm: v.string(),
  label: v.string(),
  message: v.string(),
  toast: v.string(),
});

/**
 * Plex's card (`PlexPanel`): a webhook URL the member pastes into Plex,
 * never the token itself (`POST /api/app/me/plex/url` reads it, uncached).
 * `state` words the status line; the surface, pill and steps follow the
 * web's look, where a pause before any play looks like waiting. A write
 * (`POST`, `PATCH`, `DELETE /api/app/me/plex`) answers the card again.
 */
export const AppPlexCardSchema = v.strictObject({
  /** New URL and Disconnect, while connected */
  actions: v.nullable(
    v.strictObject({
      disconnect: AppConfirmedActionSchema,
      newUrl: AppConfirmedActionSchema,
    }),
  ),
  colours: AppBrandColoursSchema,
  /** Create my Plex URL and its toast, while not connected */
  create: v.nullable(v.strictObject({ label: v.string(), toast: v.string() })),
  /** The last scrobble, once one arrived */
  lastWatched: v.nullable(AppPassLastWatchedSchema),
  name: v.string(),
  /** Pause and whose plays count, while connected */
  options: v.nullable(
    v.strictObject({
      pause: v.strictObject({
        line: v.string(),
        on: v.boolean(),
        /** The toasts after a change; Undo sends the other value back, untoasted */
        paused: v.string(),
        resumed: v.string(),
        title: v.string(),
        undo: v.string(),
      }),
      who: v.strictObject({
        /** Everyone's segment */
        all: v.string(),
        choice: v.picklist(['all', 'me']),
        /** The line under it per choice, for the client's own optimistic choice */
        lines: v.strictObject({ all: v.string(), me: v.string() }),
        /**
         * The other segment: "Only Robin", sending `accountId`; "Only you",
         * off, until a play has named an account (`accountId` null)
         */
        me: v.strictObject({
          accountId: v.nullable(v.number()),
          label: v.string(),
        }),
        title: v.string(),
      }),
    }),
  ),
  pill: v.nullable(AppConnectionPillSchema),
  state: v.picklist(['broken', 'none', 'on', 'paused', 'wait']),
  /** `at` the last scrobble, while receiving */
  status: AppStatusLineSchema,
  /** The setup steps, or the waiting ones under the URL; none once live */
  steps: v.array(v.string()),
  surface: v.picklist(['available', 'connected', 'unavailable']),
  /** The URL field, while connected: up to the token, then the mask until Show */
  url: v.nullable(
    v.strictObject({
      mask: v.string(),
      prefix: v.string(),
      words: v.strictObject({
        copied: v.string(),
        copy: v.string(),
        copyFailed: v.string(),
        hide: v.string(),
        loadFailed: v.string(),
        show: v.string(),
        /** The URL's heading on the pass: "Your URL" */
        title: v.string(),
      }),
    }),
  ),
  /** The week's scrobbles, once one arrived */
  week: v.nullable(AppPassWeekSchema),
});

export type AppPlexCard = v.InferOutput<typeof AppPlexCardSchema>;

/** A service's card (`ServicePanel` on the web) */
export const AppConnectionCardSchema = v.strictObject({
  /**
   * The series a first sync brought in so far, while it runs: "Brought in
   * · {n}" (`count` null on a run from before series were counted: the
   * title says no number), the newest posters, and `empty` before the
   * first lands (`count` 0)
   */
  broughtIn: v.nullable(
    v.strictObject({
      count: v.nullable(v.pipe(v.number(), v.integer(), v.minValue(0))),
      empty: v.string(),
      posters: v.array(AppPassPosterSchema),
      title: v.string(),
    }),
  ),
  /** The brand's colours (`ConnectedService.colours`) */
  colours: AppBrandColoursSchema,
  /**
   * Connect's label ("Connect Netflix", "Connect again"); null while
   * connected and well. A changed profile has Connect again too: the
   * member signs in afresh on the profile they want
   */
  connect: v.nullable(v.string()),
  /**
   * Disconnect (`ServiceAccountActions`), while linked: the button, the
   * question it asks first, and taking the service out of Your services
   * too, which leads when the service signed the link out
   */
  disconnect: v.nullable(
    v.strictObject({
      /** Disconnect alone: "Disconnect Netflix" */
      confirm: v.string(),
      label: v.string(),
      message: v.string(),
      remove: v.strictObject({
        /** Disconnect and take it out of Your services */
        confirm: v.string(),
        /** The member's likely pick: the service signed the link out */
        first: v.boolean(),
      }),
    }),
  ),
  /** A fact the state doesn't change ("Manual sync only"; `short` where room is tight) */
  fact: v.nullable(v.strictObject({ short: v.string(), word: v.string() })),
  id: ConnectionServiceSchema,
  /**
   * The newest episode its syncs marked; on a signed-out pass, the newest
   * the link read. Null when none, or when its status couldn't be read
   */
  lastWatched: v.nullable(AppPassLastWatchedSchema),
  /** TMDB's logo, as Settings' services carry it */
  logo: v.string(),
  name: v.string(),
  /** In place of the steps: why the app can't connect it (the extension does) */
  note: v.nullable(v.string()),
  /**
   * The titles its syncs won't match again (Not this series), linked or
   * not: while not linked and above 0, its row still opens, to that list
   * and Connect
   */
  notThisShow: v.pipe(v.number(), v.integer(), v.minValue(0)),
  pill: v.nullable(AppConnectionPillSchema),
  /**
   * The profile row while linked, where the service has profiles: "Netflix
   * profile", "Robin · 1,203 episodes in its history"
   */
  profile: v.nullable(v.strictObject({ line: v.string(), title: v.string() })),
  /** Above the connected body once the service signed the session out */
  reconnect: v.nullable(v.string()),
  /** Entries the sync couldn't settle, left to review: the page's count capsule */
  review: v.pipe(v.number(), v.integer(), v.minValue(0)),
  /** How far back, while the first sync is still to start; null otherwise */
  scope: v.nullable(AppSinceScopeSchema),
  /** Connect's sign-in in the app; null for a service the app can't sign in to */
  signIn: v.nullable(AppConnectionSignInSchema),
  /** What the card shows: not connected, live, waiting for its first sync, or signed out by the service */
  state: v.picklist(['none', 'on', 'signed-out', 'wait']),
  /** The status line under the name; `at` the last sync */
  status: AppStatusLineSchema,
  /** The setup steps while not connected */
  steps: v.array(v.string()),
  /**
   * The card's ground (`appSurface`): the brand's tint only while data
   * flows (`connected`), dimmed with no brand edge where the app can't
   * connect it (`unavailable`), plain otherwise
   */
  surface: v.picklist(['available', 'connected', 'unavailable']),
  /**
   * The Sync row while connected (`ServiceSyncRow`): its line, a lead and
   * counts that roll on their own; null while not connected
   */
  sync: v.nullable(
    v.strictObject({
      counts: v.array(
        v.strictObject({
          count: v.nullable(v.number()),
          key: v.string(),
          words: v.string(),
        }),
      ),
      /** "Last sync today at 21:14", before the lead; null before the first */
      last: v.nullable(AppMomentSchema),
      lead: v.nullable(v.string()),
      /** When the run under way was asked for, while it waits or runs: the app reads the page again until it ends */
      running: v.nullable(v.number()),
      /** The series the last run wrote episodes of; null before they were counted */
      series: v.nullable(v.number()),
      /**
       * How far back the first sync reads (under way) or read (after, read
       * only): `line` with `{day}` the day `at` written out ("From {day} to
       * today."), or Everything's line (`at` null); null before it asked, or
       * on a link from before the day was kept
       */
      since: v.nullable(
        v.strictObject({
          at: v.nullable(v.number()),
          line: v.string(),
          /** "How far back", the row's title on a live pass's page */
          title: v.string(),
        }),
      ),
      title: v.string(),
    }),
  ),
  /** Sync now's label where the member may; null otherwise */
  syncNow: v.nullable(v.string()),
  /** The week on a live pass; null otherwise */
  week: v.nullable(AppPassWeekSchema),
});

/** A build step of How it works' drawing: its parts appear in this order */
const HowItWorksStepSchema = v.pipe(
  v.number(),
  v.integer(),
  v.minValue(0),
  v.maxValue(6),
);

/**
 * One of How it works' two drawings (`across` when wide, `down` when tall):
 * its words, in the web's order; the geometry is the app's own
 */
const AppHowItWorksLayoutSchema = v.strictObject({
  /** The boxes: where it runs (`icon`), its title and lines; `accent` marks the sync job, the only part that decrypts */
  nodes: v.array(
    v.strictObject({
      accent: v.boolean(),
      icon: v.picklist([
        'api',
        'browser',
        'database',
        'history',
        'key',
        'lock',
      ]),
      lines: v.array(v.string()),
      step: HowItWorksStepSchema,
      title: v.string(),
    }),
  ),
  /** The labels on the arrows; `cyan` the path only the sync job takes */
  pills: v.array(
    v.strictObject({
      cyan: v.boolean(),
      lines: v.array(v.string()),
      step: HowItWorksStepSchema,
    }),
  ),
  /**
   * The watch history on the service: a box with its title and line, then
   * the logos in two rows of three
   */
  service: v.strictObject({
    line: v.string(),
    logos: v.array(ConnectionServiceSchema),
    title: v.string(),
  }),
  /** The dashed boxes round where each part runs: the app, tvseri.es on AWS, the service */
  zones: v.array(
    v.strictObject({ label: v.string(), sub: v.nullable(v.string()) }),
  ),
});

/** How it works (`HowItWorksDialog`): what happens to a sign-in, drawn */
const AppHowItWorksSchema = v.strictObject({
  across: AppHowItWorksLayoutSchema,
  /** Under the drawing */
  caption: v.string(),
  down: AppHowItWorksLayoutSchema,
  /** The drawing's name for VoiceOver */
  label: v.string(),
  /** The button that opens it, beside Connect */
  open: v.string(),
  /** The source, linked under the drawing */
  repo: v.strictObject({ label: v.string(), url: v.string() }),
  title: v.string(),
});

/**
 * The stack (`passes-spec` §1.2): the linked passes, Plex included, in the
 * order they were connected, and the one in front, the newest activity.
 * `cards` keeps the shared order Streaming services uses
 */
const AppWalletSchema = v.strictObject({
  front: v.nullable(v.string()),
  order: v.array(v.string()),
});

/** `GET /api/app/me/connections`: the page, in the cards' order */
export const AppConnectedAppsSchema = v.strictObject({
  cards: v.array(AppConnectionCardSchema),
  /** The groups' headings; the cards sit under `streaming` */
  groups: v.strictObject({
    /** Plex's group: its heading and what Plex needs ("Needs Plex Pass") */
    mediaServer: v.strictObject({ note: v.string(), title: v.string() }),
    streaming: v.strictObject({
      /**
       * Under the title: "Problems first, then in the order of your
       * streaming services", the link's words opening Streaming services
       */
      hint: v.strictObject({ lead: v.string(), link: v.string() }),
      title: v.string(),
    }),
  }),
  howItWorks: AppHowItWorksSchema,
  lede: v.string(),
  /** Where "More you can connect" starts: the first card under it; the count when none is */
  more: v.pipe(v.number(), v.integer(), v.minValue(0)),
  /** The card that opens on arrival: the first one the member has to act on; null when none */
  opens: v.nullable(ConnectionServiceSchema),
  /** Plex's card; null when its status couldn't be read (never "not connected") */
  plex: v.nullable(AppPlexCardSchema),
  /**
   * The Settings row's line ("Netflix connected", "Plex receiving"; an
   * invite, "Netflix, Prime Video and more", when nothing is connected)
   */
  summary: v.string(),
  /** In place of `summary` where the line ends with a moment ("Plex receiving · 21:14 today"); null otherwise */
  summaryAt: v.nullable(AppMomentSchema),
  wallet: AppWalletSchema,
  words: v.strictObject({
    /** Done in the sign-in, which hands the session over */
    done: v.string(),
    /** The heading over the services the member doesn't have */
    more: v.string(),
    /** A Connect, a link or a Disconnect whose request got no answer */
    unreachable: v.string(),
  }),
});

export type AppConnectedApps = v.InferOutput<typeof AppConnectedAppsSchema>;
export type AppConnectionCard = v.InferOutput<typeof AppConnectionCardSchema>;

/**
 * `POST /api/app/me/connections/:service/link`: the session the app read
 * from its web view at Done; the member's token says whose it is
 */
export const AppConnectionLinkInputSchema = v.strictObject({
  cookies: v.array(ConnectionCookieSchema),
  storage: v.optional(ConnectionStorageSchema),
});

/** The link's verdict. A refusal is an answer, not a failed request: `notice` says why */
export const AppConnectionLinkReplySchema = v.strictObject({
  notice: v.nullable(v.string()),
  ok: v.boolean(),
  /** The profile the session was on, where the service has them */
  profile: v.nullable(v.string()),
});

export type AppConnectionLinkReply = v.InferOutput<
  typeof AppConnectionLinkReplySchema
>;

/**
 * `POST /api/app/me/connections/:service/sync`: Sync now. `since` is the
 * first sync's How far back (a day's start; null: everything), sent only
 * while the card asks it
 */
export const AppConnectionSyncInputSchema = v.strictObject({
  since: v.optional(v.nullable(v.pipe(v.number(), v.integer(), v.minValue(0)))),
});

/** Sync now's answer: queued, or already running (what was asked for) */
export const AppConnectionSyncReplySchema = v.strictObject({
  state: v.picklist(['queued', 'running']),
});

export type AppConnectionSyncReply = v.InferOutput<
  typeof AppConnectionSyncReplySchema
>;

/**
 * `DELETE /api/app/me/connections/:service[?remove=services]`: Disconnect.
 * `removedAt` is where the service stood in Your services when the member
 * also took it out (null otherwise): Undo sends it back
 * (`AppConnectionKeepInputSchema`). `toast` is the web's toast: `undo` its
 * action's label, only when there is something to undo.
 */
export const AppConnectionDisconnectedSchema = v.strictObject({
  removedAt: v.nullable(v.pipe(v.number(), v.integer(), v.minValue(0))),
  toast: v.strictObject({
    title: v.string(),
    undo: v.nullable(v.string()),
  }),
});

export type AppConnectionDisconnected = v.InferOutput<
  typeof AppConnectionDisconnectedSchema
>;

/**
 * `POST /api/app/me/connections/:service/keep`: Undo of "Also remove … from
 * Your services". `at` is the disconnect's `removedAt`.
 */
export const AppConnectionKeepInputSchema = v.strictObject({
  at: v.pipe(v.number(), v.integer(), v.minValue(0)),
});

/** The show behind the latest mark: its art ('' where TMDB has none) */
const AppLastShowSchema = v.strictObject({
  backdrop: v.string(),
  logo: v.string(),
  title: v.string(),
});

/** One mark in the live list: "Severance S02E03 · Today, 21:14" */
const AppConnectionMarkSchema = v.strictObject({
  /** `day-first`; its `at` is what the week buckets */
  at: AppMomentSchema,
  /** "S02E03" */
  code: v.string(),
  /** Unique in the list */
  key: v.string(),
  title: v.string(),
});

/**
 * A live card's activity (the web's `LiveActivity`): the spotlight on the
 * newest mark over its show's art, the week's bars and the list under them.
 * The phone buckets `marks` into the seven days ending today on its own
 * calendar (`contract/rules/week-bars/`); a pressed day lists its marks,
 * else the first `latestCount`.
 */
const AppConnectionActivitySchema = v.strictObject({
  /** The spotlight's overline: "Last watched" */
  heading: v.string(),
  latestCount: v.pipe(v.number(), v.integer(), v.minValue(1)),
  /** Newest first, each once: the latest, then the rest of the last 8 days */
  marks: v.pipe(v.array(AppConnectionMarkSchema), v.minLength(1)),
  show: AppLastShowSchema,
  spotlight: v.strictObject({
    /** `day-first`: "Today, 21:14" */
    at: AppMomentSchema,
    code: v.string(),
    episodeTitle: v.nullable(v.string()),
  }),
  words: v.strictObject({
    /** The list's label with no day pressed: "Latest Netflix marks" */
    latest: v.string(),
    /** A pressed day's list: "Netflix marks on {day}", the day's label */
    onDay: v.string(),
    /** The bars' group: "Your week on Netflix" */
    week: v.string(),
  }),
});

/**
 * The titles a sync of this service won't match again, each with Forget
 * (`DELETE …/not-this-show?seriesId=&title=`). Kept across a Disconnect.
 */
const AppNotThisShowSchema = v.strictObject({
  items: v.pipe(
    v.array(
      v.strictObject({
        /** When it was remembered, `day`: "Oct 2" */
        at: AppMomentSchema,
        /** Forget's VoiceOver label: "Forget “Task” isn’t Task (2025)" */
        forgetLabel: v.string(),
        /** "“Task” isn’t Task (2025)" */
        line: v.string(),
        /** What Forget sends back */
        seriesId: v.number(),
        title: v.string(),
      }),
    ),
    v.minLength(1),
  ),
  /** "Netflix titles that later syncs won’t match to these series." */
  lede: v.string(),
  /** "Wrong series" (the count beside it is the items') */
  title: v.string(),
  words: v.strictObject({ forget: v.string() }),
});

/**
 * `GET /api/app/me/connections/:service`: an open card's detail, beside the
 * page's card (`AppConnectedAppsSchema`). `activity` once the first sync
 * landed; before it, `latest`, the newest entry the link read.
 */
export const AppConnectionDetailSchema = v.strictObject({
  activity: v.nullable(AppConnectionActivitySchema),
  latest: v.nullable(
    v.strictObject({
      /** `at`, "Watched ": "Watched today at 21:14" */
      at: AppMomentSchema,
      episodeTitle: v.nullable(v.string()),
      title: v.string(),
    }),
  ),
  notThisShow: v.nullable(AppNotThisShowSchema),
  /** The sync's review list; null when there's nothing to review */
  review: v.nullable(AppConnectionReviewSchema),
});

export type AppConnectionDetail = v.InferOutput<
  typeof AppConnectionDetailSchema
>;

/** `GET /api/app/me/plex`: Plex's open card, its live activity once a play arrived */
export const AppPlexDetailSchema = v.strictObject({
  activity: v.nullable(AppConnectionActivitySchema),
});

export type AppPlexDetail = v.InferOutput<typeof AppPlexDetailSchema>;

/**
 * `POST`, `PATCH` and `DELETE /api/app/me/plex`: the card after the write;
 * null when it couldn't be read again (the app reads the page)
 */
export const AppPlexReplySchema = v.strictObject({
  plex: v.nullable(AppPlexCardSchema),
});

export type AppPlexReply = v.InferOutput<typeof AppPlexReplySchema>;

/** `POST /api/app/me/plex/url`: the whole webhook URL, a secret: never kept */
export const AppPlexUrlSchema = v.strictObject({ url: v.string() });

export type AppPlexUrl = v.InferOutput<typeof AppPlexUrlSchema>;

/**
 * `GET /api/app/welcome/history`: the welcome's connect step ("Bring in the
 * rest"), the web's `HistoryChromiumPanel` in one answer. The member's own
 * services that sync by themselves, in Your services' order and never
 * reranked, each the Settings card; Plex's card; the series brought in.
 * Read when the step shows and after each of its writes: the services are
 * the ones saved by then.
 */
export const AppWelcomeHistorySchema = v.strictObject({
  /** "Brought in · {n}", filled, and its posters, newest first (up to 12) */
  broughtIn: v.strictObject({
    tiles: v.array(AppPassPosterSchema),
    title: v.string(),
  }),
  cards: v.array(AppConnectionCardSchema),
  /**
   * The step needs nothing more, as the server says: a service or Plex
   * connected now or once, or setup closed for good (the web's
   * `historyDone`): Done in place of Finish without connecting. False when
   * the setup couldn't be read
   */
  done: v.boolean(),
  /** Fold the cards past `shown`: "More services · {n}" and "Fewer services"; null with none past it */
  expand: v.nullable(v.strictObject({ fewer: v.string(), more: v.string() })),
  /**
   * The step's foot: its one action, leaving for Home ("Skip to Home"
   * with nothing connected, "Go to Home" after), the line beside it while
   * something is connected, and whether it is the step's primary (nothing
   * left to press on a pass: no first sync waiting for Sync now)
   */
  foot: v.strictObject({
    label: v.string(),
    line: v.nullable(v.string()),
    primary: v.boolean(),
  }),
  /** The headings; the welcome has no order line */
  groups: v.strictObject({
    mediaServer: v.strictObject({ note: v.string(), title: v.string() }),
    streaming: v.strictObject({ title: v.string() }),
  }),
  howItWorks: AppHowItWorksSchema,
  /**
   * The card that opens on its own: one just linked, waiting for its first
   * sync. Settings' `opens` differs on purpose: this step connects, it
   * doesn't repair
   */
  opens: v.nullable(ConnectionServiceSchema),
  plex: v.nullable(AppPlexCardSchema),
  /** Cards shown before More */
  shown: v.pipe(v.number(), v.integer(), v.minValue(1)),
  /** The member's services that can't connect yet, worded; null for none */
  unconnectable: v.nullable(v.string()),
  wallet: AppWalletSchema,
  /** The cards' words, as Settings' (the step has no "More you can connect") */
  words: v.strictObject({ done: v.string(), unreachable: v.string() }),
});

export type AppWelcomeHistory = v.InferOutput<typeof AppWelcomeHistorySchema>;
